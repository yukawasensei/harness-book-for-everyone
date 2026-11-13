import { DEFAULT_THREAD_ID } from "../project/threads.js";
import { randomUUID } from "node:crypto";
import { STAGES } from "../contracts/index.js";
import type { ProjectStore } from "../project/store.js";
import type { ProjectEvents } from "./events.js";
import type { NoticeKind, TimelineItem, TranscriptItem } from "./protocol.js";

type NewItem = TimelineItem extends infer Item ? Item extends TimelineItem
  ? Omit<Item, "id" | "at"> & (Item extends { kind: "assistant_note" } ? { notice_kind: NoticeKind } : unknown)
  : never : never;

/** 仅兼容旧日志，沿用旧界面的关键词顺序；新提示必须显式指定类型。 */
function inferLegacyNoticeKind(text: string): NoticeKind {
  if (text.includes("配额") || text.includes("429")) return "quota";
  if (text.includes("待更新")) return "stale";
  if (text.includes("中断")) return "interrupted";
  return "info";
}
const labels: Record<string, string> = {
  suggest_brief: "起草项目简报",
  read_upstream: "读取上游产物", write_draft: "提交草稿", write_scene: "提交单场剧本",
  remove_scene: "删除场次", write_scene_shots: "提交单场分镜", remove_scene_shots: "删除单场分镜",
  read_version: "读取被评版本", submit_diagnosis: "提交诊断（仅参考）", finalize_draft: "汇总草稿", propose_directions: "提出故事方向",
};
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function entryTimestamp(entry: Record<string, unknown>): string | undefined {
  return typeof entry.timestamp === "string" && entry.timestamp ? entry.timestamp : undefined;
}

/** 从 session 的 stage_run_end 取整轮耗时，供历史工具折叠行显示。 */
export function restoreRunDurationMs(entries: Record<string, unknown>[]): number | undefined {
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const entry = entries[i]!;
    if (entry.type !== "custom" || entry.customType !== "stage_run_end") continue;
    const ms = record(entry.data).duration_ms;
    if (typeof ms === "number" && Number.isFinite(ms) && ms > 0) return ms;
  }
  return undefined;
}

/** 只挑 assistant 文本与工具调用；custom 中的系统提示、用户提示和上下文均不出站。 */
export function restoreTranscript(entries: Record<string, unknown>[], clean: (data: unknown) => unknown): TranscriptItem[] {
  const items: TranscriptItem[] = [];
  const calls = new Map<string, Extract<TranscriptItem, { type: "tool" }>>();
  for (const entry of entries) {
    if (entry.type !== "message") continue;
    const message = record(entry.message);
    const content = Array.isArray(message.content) ? message.content.map(record) : [];
    const at = entryTimestamp(entry);
    if (message.role === "assistant") {
      for (const part of content) {
        if (part.type === "text" && typeof part.text === "string") items.push({ type: "text", text: part.text });
        if (part.type === "toolCall" && typeof part.name === "string" && typeof part.id === "string") {
          const tool: Extract<TranscriptItem, { type: "tool" }> = {
            type: "tool", name: part.name, label: labels[part.name] ?? "工具调用",
            args_summary: JSON.stringify(clean(part.arguments ?? {})).slice(0, 800), ok: false,
            ...(at ? { started_at: at, at } : {}),
          };
          calls.set(part.id, tool); items.push(tool);
        }
      }
    } else if (message.role === "toolResult") {
      const tool = calls.get(String(message.toolCallId));
      if (tool) {
        tool.ok = message.isError !== true;
        if (!tool.ok) tool.error = content.filter(p => p.type === "text" && typeof p.text === "string").map(p => p.text).join("\n");
        if (at) {
          tool.ended_at = at;
          tool.at = at;
        }
      }
    }
  }
  // 最后再脱敏，避免摘要截断造成已知令牌无法匹配。
  return clean(items) as TranscriptItem[];
}

/** 追加日志以同一 id 更新运行状态；读取时折叠，SSE 客户端也按 id 替换。 */
export class ProjectTimeline {
  constructor(private store: ProjectStore, private events: ProjectEvents, private clean: (data: unknown) => unknown) {}

  private legacy(id: string): TimelineItem[] {
    const project = this.store.load(id), audit = this.store.readAudit(id);
    const items: TimelineItem[] = [];
    for (const stage of STAGES) {
      for (const version of project.stages[stage].versions) {
        const at = this.store.versionTimestamp(id, stage, version);
        items.push({ kind: "review_request", id: `legacy-request-${stage}-${version}`, at, stage, version });
        const decisions = audit.filter(row => row.stage === stage && row.version === version && ["adopted", "discarded", "changes_requested", "switch_adoption"].includes(String(row.action)));
        if (decisions.length) {
          for (const [index, row] of decisions.entries()) items.push({
            kind: "review_decision", id: `legacy-decision-${stage}-${version}-${index}`, at: typeof row.at === "string" ? row.at : at,
            stage, version, decision: row.action === "switch_adoption" ? "adopted" : row.action as "adopted" | "discarded" | "changes_requested",
            ...(typeof row.note === "string" ? { note: row.note } : {}),
          });
        } else {
          const review = project.stages[stage].reviews?.[version];
          if (review && review.status !== "pending") items.push({ kind: "review_decision", id: `legacy-decision-${stage}-${version}`, at: review.at ?? at, stage, version, decision: review.status, ...(review.note ? { note: review.note } : {}) });
        }
      }
    }
    return items.sort((a, b) => a.at.localeCompare(b.at));
  }

  private entries(id: string, threadId = DEFAULT_THREAD_ID): TimelineItem[] {
    const folded = new Map<string, TimelineItem>();
    for (const item of this.store.threads.read(id, threadId) ?? (threadId === DEFAULT_THREAD_ID ? this.legacy(id) : [])) {
      const normalized = item.kind === "assistant_note" && item.notice_kind === undefined
        ? { ...item, notice_kind: inferLegacyNoticeKind(item.text) } : item;
      folded.set(item.id, { ...normalized, thread_id: threadId });
    }
    return [...folded.values()];
  }

  read(id: string, threadId = DEFAULT_THREAD_ID): TimelineItem[] {
    const items = this.entries(id, threadId);
    if (items.some(item => item.kind === "run")) {
      const sessions = this.store.readSessions(id);
      for (const item of items) if (item.kind === "run") {
        const entries = sessions.find(entries => entries.some(entry => entry.type === "custom" && entry.customType === "web_run" && record(entry.data).run_id === item.run_id));
        item.transcript = entries ? restoreTranscript(entries, this.clean) : [];
        const durationMs = entries ? restoreRunDurationMs(entries) : undefined;
        if (durationMs !== undefined) item.duration_ms = durationMs;
      }
    }
    return this.clean(items) as TimelineItem[];
  }

  add(id: string, input: NewItem, threadId = DEFAULT_THREAD_ID): TimelineItem {
    const item = { ...input, thread_id: threadId, id: randomUUID(), at: new Date().toISOString() } as TimelineItem;
    this.write(id, item, threadId);
    return this.clean(item) as TimelineItem;
  }

  updateRun(id: string, runId: string, fields: Partial<Extract<TimelineItem, { kind: "run" }>>, threadId = DEFAULT_THREAD_ID) {
    const item = this.entries(id, threadId).find(item => item.kind === "run" && item.run_id === runId);
    if (!item || item.kind !== "run") return;
    this.write(id, { ...item, ...fields, kind: "run", id: item.id, run_id: runId }, threadId);
  }

  /** 在项目状态变动前固定旧项目的合成时间线，始终写入新文件。 */
  prepare(id: string, threadId = DEFAULT_THREAD_ID) {
    if (this.store.threads.read(id, threadId) === null) {
      this.store.threads.append(id, threadId, threadId === DEFAULT_THREAD_ID ? this.legacy(id) : []);
    }
  }

  private write(id: string, item: TimelineItem, threadId: string) {
    this.prepare(id, threadId);
    this.store.threads.append(id, threadId, [item]);
    this.events.publish(id, { type: "timeline_item", thread_id: threadId, item: this.clean(item) as TimelineItem });
  }

  recover() {
    for (const project of this.store.list()) {
      for (const thread of this.store.threads.list(project.id)) {
        for (const item of this.entries(project.id, thread.id)) if (item.kind === "run" && item.status === "running") {
          this.updateRun(project.id, item.run_id, { status: "interrupted", stop_reason: "interrupted" }, thread.id);
          this.add(project.id, { kind: "assistant_note", notice_kind: "interrupted", text: "服务重启，上次运行已中断，请重新发消息或从暂存继续。" }, thread.id);
        }
      }
    }
  }
}
