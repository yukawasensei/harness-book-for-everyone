import { DEFAULT_THREAD_ID } from "../project/threads.js";
import { STAGES, type Stage } from "../contracts/index.js";
import type { ProjectStore } from "../project/store.js";
import { stagePrompt } from "../agent/prompts.js";
import { assertRunnable, reviewOf } from "../workflow/index.js";
import { HttpError, validation } from "./http.js";
import type { MessageResponse, NoticeKind } from "./protocol.js";
import type { StageRuns } from "./runs.js";

export const stageNames: Record<Stage, string> = { story: "故事", script: "剧本", bible: "设定集", board: "分镜板" };
export function startFailureKind(error: unknown): NoticeKind {
  return error instanceof HttpError && error.status === 429 ? "quota" : "error";
}
export function pendingVersion(state: ReturnType<ProjectStore["load"]>["stages"][Stage]) {
  return [...state.versions].reverse().find(v => v > (state.adopted_version ?? 0) && reviewOf(state, v).status === "pending");
}

function nextStage(store: ProjectStore, id: string, stale = false): Stage | undefined {
  const project = store.load(id);
  return STAGES.find(stage => {
    if (project.stages[stage].status !== (stale ? "stale" : "ready")) return false;
    try { assertRunnable(project.stages, stage); stagePrompt(stage); return true; } catch { return false; }
  });
}

export async function routeMessage(runs: Pick<StageRuns, "timeline" | "assertIdle" | "start">, store: ProjectStore, busy: boolean, id: string, text: string, threadId = DEFAULT_THREAD_ID): Promise<MessageResponse> {
  validation(() => store.threads.get(id, threadId));
  if (busy) {
    store.auditAction(id, "message_routed", { rule: 1, action_taken: "busy" });
    runs.assertIdle(id);
  }
  // 改稿会先更新项目审阅状态，必须在此之前固定默认主线的旧历史。
  runs.timeline.prepare(id);
  const item = runs.timeline.add(id, { kind: "user_message", text }, threadId);
  const project = store.load(id);
  const pendingStage = STAGES.find(stage => pendingVersion(project.stages[stage]) !== undefined);
  const stage = pendingStage ?? nextStage(store, id) ?? nextStage(store, id, true);
  const stale = stage !== undefined && project.stages[stage].status === "stale";
  const action = pendingStage ? "revise" : stage ? "run" : "none";
  const rule = pendingStage && !stale ? 2 : stage && !stale ? 3 : STAGES.every(s => project.stages[s].status === "adopted") ? 4 : 5;
  store.auditAction(id, "message_routed", { rule, action_taken: action, ...(stage ? { stage } : {}) });
  if (!stage) {
    runs.timeline.add(id, { kind: "assistant_note", notice_kind: rule === 4 ? "info" : "stale", text: rule === 4 ? "全流程已完成，可在右侧查看或对某一阶段返工" : "请先处理上游待更新内容，再继续运行。" }, threadId);
    return { action: "none", item };
  }
  if (stale) runs.timeline.add(id, { kind: "assistant_note", notice_kind: "stale", text: `${stageNames[stage]}待更新，将把本条消息作为重跑要求。` }, threadId);
  let reviseFrom: number | undefined;
  if (pendingStage) {
    const version = pendingVersion(project.stages[stage])!;
    reviseFrom = version;
    validation(() => store.requestChanges(id, stage, version, text));
    runs.timeline.add(id, { kind: "review_decision", stage, version, decision: "changes_requested", note: text }, threadId);
  }
  try {
    const run = await runs.start(id, stage, text, reviseFrom, { confirmed: stale || project.stages[stage].adopted_version !== null, staging: "restart", threadId });
    return { action, item, run };
  } catch (error) {
    runs.timeline.add(id, { kind: "assistant_note", notice_kind: startFailureKind(error), text: error instanceof HttpError ? error.message : "未能启动，请检查服务端运行记录。" }, threadId);
    throw error;
  }
}

