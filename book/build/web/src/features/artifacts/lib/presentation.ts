import type { ProjectDetail, RunInfo, RunResult } from "../../../../../src/server/protocol.js";
import type { SceneChanges, Stage } from "../../../../../src/contracts/index.js";
import type { StageStatus, ReviewStatus } from "../../../../../src/workflow/index.js";
import { translateValidationError, type ValidationContext } from "../../../lib/format/validation-errors.js";
import { revisionChangeLines, reviewCardSummaryLines } from "./revision-summary.js";
import { stopReason } from "../../runs/lib/stop-reason.js";

/** 与 chat 时间线条目结构对齐的最小只读形状（避免 artifacts→chat 深依赖）。 */
export type LiveRow =
  | { kind: "text" | "user" | "note"; id: string; text: string; at?: string; details?: string[] }
  | { kind: "tool"; id: string; name: string; args: unknown; status: "running" | "success" | "error" | "unknown"; result?: unknown };

export const stageNames: Record<Stage, string> = {
  story: "故事", script: "剧本", bible: "设定集", board: "分镜板",
};
export * from "./review-copy.js";

/** 交稿摘要用的条目数：剧本数场，分镜板数镜头。 */
export function countSubmissionItems(stage: Stage, value: unknown): number | undefined {
  if (!value || typeof value !== "object") return undefined;
  if (stage === "script") {
    const scenes = (value as { scenes?: unknown }).scenes;
    return Array.isArray(scenes) ? scenes.length : undefined;
  }
  if (stage === "board") {
    const shots = (value as { shots?: unknown }).shots;
    return Array.isArray(shots) ? shots.length : undefined;
  }
  return undefined;
}

/** 对话流 · 自我修正说明（文案稿第 3 节）。n 为含成功在内的提交次数，默认 2。 */
export const SELF_CORRECTION_TITLE = "首次提交未通过检查，已自动补全并重新交稿";
export function selfCorrectionDetail(reason: string, attempts = 2): string {
  const trimmed = reason.trim() || "格式检查未通过";
  const n = Number.isSafeInteger(attempts) && attempts >= 2 ? attempts : 2;
  if (n === 2) {
    return `第 1 次提交因「${trimmed}」被系统拦下；助手已按规则修正并完成第 2 次提交。`;
  }
  return `前 ${n - 1} 次提交因「${trimmed}」被系统拦下；助手已按规则修正并完成第 ${n} 次提交。`;
}
export function composerGuidance(project: Pick<ProjectDetail, "stages">, stage: Stage) {
  if (Object.values(project.stages).every(state => state.status === "adopted")) return "全流程已完成 · 可查看产物或确认返工";
  if (project.stages[stage].status === "stale") return "本阶段待更新，请选择上方处理方式";
  if (project.stages[stage].adopted_version !== null) return "本阶段已采用 · 可查看产物或确认返工";
  return stage === "board" ? "审阅并采用后完成四阶段" : "采用后才能继续下一步";
}
export const reviewLabels: Record<ReviewStatus, string> = {
  pending: "待审阅", adopted: "已采用", discarded: "已丢弃", changes_requested: "要求修改",
};
const stageLabels: Record<StageStatus, string> = {
  locked: "锁定", ready: "可运行", pending_review: reviewLabels.pending, adopted: reviewLabels.adopted, stale: "待更新",
};
const statusHelpText: Record<string, string> = {
  锁定: "上一道还没采用，这一道先不能跑。",
  可运行: "这一道可以开始运行了。",
  待审阅: "AI 已交稿，等你采用、丢弃或要求修改。",
  已采用: "这道已经定稿；采用后下一道才会解锁。",
  待更新: "上游改过了，这一道需要你再处理一下。",
  运行中: "正在生成这一道，请稍等。",
  暂未开放: "这一道还没开放运行。",
  加载中: "正在读取这一道的状态。",
};
export function stageStatusHelp(label: string): string | null {
  return statusHelpText[label] ?? null;
}
export function stageBadge(status: StageStatus | undefined, stage: Stage, running: Pick<RunInfo, "stage"> | null, implemented = true) {
  if (!implemented) return { text: "暂未开放", className: "unavailable" };
  return running?.stage === stage ? { text: "运行中", className: "running" }
    : { text: status ? stageLabels[status] : "加载中", className: status ?? "" };
}

/** 是否已跑过任一阶段（有版本、在跑、或留下次运行记录）。 */
export function projectHasProgress(project: Pick<ProjectDetail, "stages" | "running" | "last_run">): boolean {
  return !!project.running || !!project.last_run
    || Object.values(project.stages).some(state => state.versions.length > 0);
}

/** 一眼该点的下一步：运行中 > 待审阅 > 可运行 > 待更新。 */
export function nextActionStage(
  project: Pick<ProjectDetail, "stages" | "running">,
  runnableStages: readonly Stage[],
  order: readonly Stage[] = ["story", "script", "bible", "board"],
): Stage | null {
  if (project.running) return project.running.stage;
  for (const priority of ["pending_review", "ready", "stale"] as const) {
    for (const stage of order) {
      if (!runnableStages.includes(stage)) continue;
      if (project.stages[stage].status === priority) return stage;
    }
  }
  return null;
}

/** 当前阶段的引导必须与可运行状态、人工采用状态一致。 */
export function artifactGuidance(stage: Stage, implemented: boolean, adoptedVersion: number | null = null) {
  if (!implemented) return {
    empty: `${stageNames[stage]}暂未开放，当前没有可查看的草稿。`,
    footer: `${stageNames[stage]}暂未开放运行。`,
  };
  if (adoptedVersion !== null) return {
    empty: `本阶段已采用 v${adoptedVersion}，请选择版本查看内容。`,
    footer: `本阶段已采用 v${adoptedVersion}；可返工生成新版本或切换采用版本，下游将检查来源。`,
  };
  return { empty: "运行后可在这里查看和审阅草稿。", footer: "先查看草稿，再决定采用、丢弃或要求修改。" };
}

/** 服务端保留技术原因；页面用读者能理解的说法呈现。 */
export function readerMessage(text: string): string {
  const unavailable = text.match(/^(\w+) 系统提示模板尚未实现/);
  if (unavailable && unavailable[1] in stageNames) return `${stageNames[unavailable[1] as Stage]}暂未开放运行。`;
  return translateValidationError(text.replace(/不能运行 (\w+)：当前状态 adopted；已采用阶段的返工留到 P\d+/g,
    (_match, stage: Stage) => `${stageNames[stage] ?? stage}已采用，暂不支持再次运行。`)
    .replace(/；(?:已采用阶段的)?返工留到 P\d+/g, "；已采用的版本暂不支持修改")
    .replace(/待采用|待确认/g, "待审阅").replaceAll("重交/新增", "重交")
    .replace(/；(?:重交|沿用|删除) 无(?=[；。]|$)/g, ""))
    .replace(/\b(story|script|bible|board)\b/g, key => stageNames[key as Stage])
    .replace(/(?:status=)?\b(pending_review|changes_requested|discarded|adopted|pending|locked|ready)\b/g,
      key => ({ ...stageLabels, ...reviewLabels } as Record<string, string>)[key.replace("status=", "")] ?? key);
}

export function revisionDescription(revision?: SceneChanges, stage?: Stage): string | null {
  if (!revision || revision.revise_from === null) return null;
  if (stage === "story" || stage === "bible") return reviewCardSummaryLines(stage, revision).join("；");
  const lines = revisionChangeLines(revision);
  return `相对 v${revision.revise_from}：${lines.join("；") || "没有条目变动"}`;
}

export function currentRunDisplay(running: RunInfo | null | undefined, last: RunResult | null | undefined) {
  if (running) return { stage: running.stage, text: running.abort_requested ? "正在中断" : "运行中", failed: false, stopReason: null, errors: [] as string[] };
  return last ? { stage: last.stage, ...runSummary(last), stopReason: last.stop_reason, errors: last.errors } : null;
}

export function scriptProgress(running: RunInfo | null | undefined, rows: LiveRow[]): string | null {
  if (running?.stage !== "script" && running?.stage !== "board") return null;
  for (const row of [...rows].reverse()) {
    if (row.kind !== "tool" || !row.id.startsWith(`${running.id}:`) || row.status !== "success" || !["write_scene", "remove_scene", "write_scene_shots", "remove_scene_shots"].includes(row.name)) continue;
    const result = row.result;
    if (!result || typeof result !== "object" || !("details" in result)) continue;
    const details = result.details;
    if (!details || typeof details !== "object") continue;
    const count = "scene_count" in details ? details.scene_count : null;
    if (typeof count === "number" && Number.isSafeInteger(count) && count >= 0) return `已暂存 ${count} 场`;
  }
  return "等待暂存进度";
}

export const DEMO_CHANGE_NOTE = "把孩子换成一位老站长，保留空白格的意象。";
export const DEMO_SCRIPT_CHANGE_NOTE = "只修改 S02：让程禾先询问陆岑是否愿意讲述，其他场保持原样。";
export const DEMO_BIBLE_CHANGE_NOTE = "保留角色与出场场次，只把程禾外套改为深灰色。";
export const DEMO_STORYBOARD_CHANGE_NOTE = "只修改 S02：首镜缓慢推近程禾，先征求陆岑讲述意愿，其余场保持原样。";
export const demoChangeNote = (stage: Stage) => stage === "board" ? DEMO_STORYBOARD_CHANGE_NOTE : stage === "script" ? DEMO_SCRIPT_CHANGE_NOTE : stage === "bible" ? DEMO_BIBLE_CHANGE_NOTE : DEMO_CHANGE_NOTE;
export const DEMO_REVISION_NOTICE = "离线演示的修改结果为预设内容";
export function demoRevisionNotice(demo: boolean, note: string, stage: Stage = "story"): string | null {
  return demo && note !== demoChangeNote(stage) ? DEMO_REVISION_NOTICE : null;
}

export function runRequestText(stage: Stage, instructions: string, revision?: { version: number; note: string }): string {
  if (!revision) return instructions.trim() || `运行${stageNames[stage]}`;
  return `按意见修改${stageNames[stage]} v${revision.version}\n修改意见：\n${revision.note}`
    + (instructions.trim() ? `\n\n补充要求：\n${instructions.trim()}` : "");
}

export function runSummary(run: RunResult): { text: string; failed: boolean } {
  const status = stopReason(run.stop_reason);
  const labels: Record<string, string> = {
    draft_written: "草稿已保存，待审阅", model_error: "模型请求失败", aborted: "运行已中断",
  };
  const text = Object.hasOwn(labels, run.stop_reason) ? labels[run.stop_reason] : status.label;
  const errors = run.stop_reason === "draft_written" && run.errors.length ? `；过程中被校验拒绝 ${run.errors.length} 次` : "";
  return { text: text + errors, failed: status.tone !== "success" && run.stop_reason !== "aborted" };
}

function resultText(result: unknown): string | null {
  if (result && typeof result === "object" && "content" in result && Array.isArray(result.content)) {
    const texts = result.content.flatMap((item: unknown) => {
      if (item && typeof item === "object" && "type" in item && item.type === "text" && "text" in item && typeof item.text === "string" && item.text.trim()) {
        return [item.text];
      }
      return [];
    });
    if (texts.length) return texts.join("\n");
  }
  return null;
}

/** 会话错误可能是序列化工具结果；结构只留在技术详情。 */
export function readableError(raw: string, context?: ValidationContext): string {
  let current: unknown = raw;
  for (let depth = 0; depth < 8; depth += 1) {
    if (typeof current === "string") {
      const text = current;
      try { current = JSON.parse(text); continue; }
      catch {
        const translated = readerMessage(translateValidationError(text, context));
        return /[\u3400-\u9fff]/.test(translated) ? translated : "运行失败，请查看技术详情。";
      }
    }
    if (current && typeof current === "object") {
      const text = resultText(current);
      if (text) { current = text; continue; }
      if ("message" in current && typeof current.message === "string") { current = current.message; continue; }
    }
    break;
  }
  return "未收到可读错误原因，请查看技术详情。";
}

export function toolResultText(result: unknown): string | null {
  const text = resultText(result);
  return text ? readerMessage(text) : null;
}

export function toolErrorText(result: unknown, context?: ValidationContext): string {
  const raw = resultText(result);
  return raw ? readableError(raw, context) : "工具执行被拒绝；未收到可读原因，请在技术详情中展开查看原始结果。";
}

export function missingEventsNotice(project: ProjectDetail | null, rows: LiveRow[]): string | null {
  if (!project) return null;
  const run = project.running ?? project.last_run;
  const unseen = run
    ? !rows.some(row => row.id === run.id || row.id.startsWith(`${run.id}:`))
    : !rows.length && Object.values(project.stages).some(stage => stage.versions.length > 0);
  return unseen ? "刷新前的实时事件未保存，可在会话记录中查看。" : null;
}
