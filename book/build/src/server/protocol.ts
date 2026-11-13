import type { Stage } from "../contracts/index.js";
import type { Project } from "../project/store.js";
import type { runStage } from "../agent/run.js";
import type { Basis } from "../project/provenance.js";
import type { ProjectStore } from "../project/store.js";

export type TranscriptItem =
  | { type: "text"; text: string }
  | {
      type: "tool";
      name: string;
      label: string;
      args_summary: string;
      ok: boolean;
      error?: string;
      /** @deprecated 旧单一时间戳；新路径用 started_at / ended_at */
      at?: string;
      /** 工具调用开始（assistant 消息 timestamp） */
      started_at?: string;
      /** 工具结果结束（toolResult 消息 timestamp） */
      ended_at?: string;
    };
interface TimelineBase { id: string; at: string; thread_id?: string }
export type NoticeKind = "quota" | "stale" | "error" | "interrupted" | "info";
export type TimelineItem = TimelineBase & (
  | { kind: "user_message"; text: string }
  | { kind: "assistant_note"; text: string; notice_kind?: NoticeKind; direction_set?: number | null }
  | { kind: "run"; purpose?: "diagnosis" | "brief_draft"; target_version?: number; run_id: string; stage: Stage; revise_from?: number; status: "running" | "done" | "failed" | "interrupted"; stop_reason?: string; version?: number; duration_ms?: number; transcript?: TranscriptItem[] }
  | { kind: "review_request"; stage: Stage; version: number }
  | { kind: "review_decision"; stage: Stage; version: number; decision: "adopted" | "discarded" | "changes_requested"; note?: string }
);
export interface TimelineResponse { items: TimelineItem[]; thread_id?: string }
export type { ThreadSummary } from "../project/threads.js";
export interface ThreadsResponse { threads: import("../project/threads.js").ThreadSummary[]; default_thread_id: string }
/** id 是 sessions 文件名去掉 .jsonl；run_id 是可选的网页运行 ID，不能互换。 */
export interface RunRecordSummary {
  purpose?: "diagnosis" | "brief_draft";
  target_version?: number;
  id: string;
  run_id?: string;
  thread_id?: string;
  stage: Stage | null;
  started_at: string;
  duration_ms: number | null;
  stop_reason: string | null;
  turns: number | null;
  has_errors: boolean;
  /** 扫描未覆盖全文件时，摘要可能不完整。null 表示未知，不补成 0。 */
  scan_truncated: boolean;
}
export interface RunRecordsResponse { records: RunRecordSummary[]; truncated: boolean }
export interface RunRecordEvent {
  line: number;
  event?: Record<string, unknown>;
  error?: "invalid_json" | "invalid_event" | "line_too_large";
  original_bytes?: number;
  /** JSON Pointer；字符串长度以 UTF-16 code units 计，容器以元素/属性数计。 */
  truncations?: { path: string; original_length: number; unit: "utf16" | "items" | "properties" | "depth" }[];
}
export interface RunRecordResponse {
  id: string;
  events: RunRecordEvent[];
  truncated: boolean;
  limits: { field_chars: number; line_bytes: number; scan_bytes: number; response_bytes: number; events: number; depth: number; container_items: number };
}
export type MessageAction = "revise" | "run" | "none";
export interface MessageResponse { action: MessageAction; item: TimelineItem; run?: RunInfo }

export interface RunInfo {
  purpose?: "diagnosis" | "brief_draft";
  target_version?: number;
  thread_id?: string;
  id: string;
  stage: Stage;
  started_at: string;
  abort_requested: boolean;
}
type StageResult = Awaited<ReturnType<typeof runStage>>;
// 中断恢复与旧会话可能没有用量摘要；缺失不补成 0。
export type RunOutcome = Pick<StageResult, "stop_reason" | "errors"> & Partial<Omit<StageResult, "stop_reason" | "errors">>;
export type RunResult = RunInfo & RunOutcome;
export interface ProjectDetail extends Project {
  updated_at: string;
  running: RunInfo | null;
  last_run: RunResult | null;
  run_blocked_reasons: Record<Stage, string | null>;
  staging?: Partial<Record<Stage, { count: number; revise_from: number | null; based_on: Basis } | null>>;
  bible_impact?: ReturnType<ProjectStore["bibleImpact"]>;
  reassemble_reason?: string | null;
}
export interface ServerConfig {
  deployment?: "local" | "hosted";
  user_id?: string;
  mode: "demo" | "model";
  runnable_stages: Stage[];
  readonly model?: string;
}
type SessionEvent = (
  | { type: "agent_start" | "agent_end" }
  | { type: "message_update"; assistantMessageEvent: { type: "text_delta"; delta: string; contentIndex: number } }
  | { type: "tool_execution_start"; toolCallId: string; toolName: string; args: unknown }
  | { type: "tool_execution_update"; toolCallId: string; toolName: string; partialResult: unknown }
  | { type: "tool_execution_end"; toolCallId: string; toolName: string; result: unknown; isError: boolean }
) & { stage: Stage; run_id: string };
export type ProjectEvent = (SessionEvent
  | { type: "timeline_item"; item: TimelineItem }
  | { type: "staging_restored"; stage: Stage; run_id: string; ids: string[]; unit: "场" | "镜" }
  | { type: "project_state"; project: ProjectDetail }
  | { type: "run_started"; run: RunInfo }
  | { type: "run_ended"; run: RunResult }) & { thread_id?: string };
