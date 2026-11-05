import type { ProjectStore } from "../project/store.js";
import type { ProjectTimeline } from "./timeline.js";
import type { ProjectEvents } from "./events.js";
import type { NoticeKind, RunResult } from "./protocol.js";
import { DEFAULT_THREAD_ID } from "../project/threads.js";
import { stageNames } from "./run-routing.js";

/** 方向提案是成功的等待人节点，不生成审稿请求，也不计作失败。 */
export function completeRun(store: ProjectStore, timeline: ProjectTimeline, events: ProjectEvents,
  id: string, run: RunResult, beforeVersion: number, reviseFrom: number | undefined,
  notifyOthers: (text: string, kind: NoticeKind) => void) {
  const threadId = run.thread_id ?? DEFAULT_THREAD_ID;
  if (run.purpose === "diagnosis" || run.purpose === "brief_draft") {
    const drafting = run.purpose === "brief_draft";
    const ok = run.stop_reason === (drafting ? "brief_suggested" : "diagnosis_submitted");
    const interrupted = ["aborted", "interrupted"].includes(run.stop_reason);
    timeline.updateRun(id, run.id, { status: ok ? "done" : interrupted ? "interrupted" : "failed", stop_reason: run.stop_reason }, threadId);
    const text = ok ? drafting ? "项目简报建议已保存，请确认建议字段并回答关键问题后继续。" : `${stageNames[run.stage]} v${run.target_version} 的诊断已完成，仅参考；可选择问题后返工。` : `${drafting ? "简报起草" : "诊断"}${interrupted ? "已中断" : "失败"}，请检查运行记录。`;
    timeline.add(id, { kind: "assistant_note", notice_kind: ok ? "info" : interrupted ? "interrupted" : "error", text }, threadId);
    events.publish(id, { type: "run_ended", run, thread_id: threadId });
    notifyOthers(text, ok ? "info" : "error"); return;
  }
  const versions = store.load(id).stages[run.stage].versions.filter(v => v > beforeVersion);
  if (reviseFrom !== undefined && (run.stage === "story" || run.stage === "bible")) {
    for (const version of versions) store.saveVersionMetadata(id, run.stage, version, {
      revision: { revise_from: reviseFrom, resubmitted: [], reused: [], removed: [] },
    });
  }
  const interrupted = ["aborted", "interrupted"].includes(run.stop_reason);
  const proposed = run.stop_reason === "directions_proposed";
  timeline.updateRun(id, run.id, {
    status: interrupted ? "interrupted" : run.stop_reason === "draft_written" || proposed ? "done" : "failed",
    stop_reason: run.stop_reason, ...(versions.length ? { version: versions.at(-1) } : {}),
  }, threadId);
  for (const version of versions) timeline.add(id, { kind: "review_request", stage: run.stage, version }, threadId);
  if (proposed) timeline.add(id, { kind: "assistant_note", notice_kind: "info",
    direction_set: store.readDirections(id).current_version, text: "故事方向已提出，请选择一个方向或明确跳过后继续。" }, threadId);
  else if (run.stop_reason !== "draft_written") timeline.add(id, { kind: "assistant_note", notice_kind: interrupted ? "interrupted" : "error", text: `${stageNames[run.stage]}运行${run.stop_reason === "aborted" ? "已中断" : "失败"}，已停下。请检查运行记录后重试。` }, threadId);
  events.publish(id, { type: "run_ended", run, thread_id: threadId });
  const notice = proposed ? "故事方向已在另一会话提出，等待选择或明确跳过"
    : versions.length ? `${stageNames[run.stage]} v${versions.at(-1)} 已在另一会话交稿`
      : `${stageNames[run.stage]}在另一会话的运行${interrupted ? "已中断" : "失败"}`;
  notifyOthers(notice, versions.length || proposed ? "info" : interrupted ? "interrupted" : "error");
}
