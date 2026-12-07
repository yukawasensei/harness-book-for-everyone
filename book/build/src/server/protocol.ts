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
export interface RunRecordCompaction {
  turn: number;
  tokens_before: number;
  tokens_after: number;
}

export interface RunRecordResponse {
  id: string;
  events: RunRecordEvent[];
  compactions?: RunRecordCompaction[];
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

// B2 工作区 HTTP 与 SSE 协议。现行工序路由仍使用上方的类型。
export interface WorkspaceProjectParams {
  id: string;
}

export interface WorkspaceQuestionParams extends WorkspaceProjectParams {
  question_id: string;
}

export interface WorkspaceDeliveryParams extends WorkspaceProjectParams {
  delivery_id: string;
}

export interface WorkspaceSnapshotParams extends WorkspaceProjectParams {
  snapshot_id: string;
}

export interface WorkspaceProject {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  active_run: { id: string; started_at: string; status: "running" | "stopping" } | null;
  attention: "question" | "delivery" | null;
}

export interface WorkspaceCreateProjectRequest {
  title?: string;
}

export interface WorkspaceRenameProjectRequest {
  title: string;
}

export type WorkspaceDeleteProjectResponse = void;

export interface WorkspaceIssue {
  severity: "warning" | "error";
  path: string;
  line?: number;
  field?: string;
  message: string;
  hint: string;
}

export interface WorkspaceCheck {
  status: "unchecked" | "ok" | "warning" | "error";
  issues: WorkspaceIssue[];
}

export interface WorkspaceFileVersion {
  path: string;
  hash: string;
}

export interface WorkspaceDeliveryFile {
  path: string;
  hash: string | null;
  auto_listed?: true;
  changed_since_adoption?: true;
}

export interface WorkspaceFileEntry extends WorkspaceFileVersion {
  kind: "file";
  read_only: boolean;
  check: WorkspaceCheck;
  stale: boolean;
}

export type WorkspaceEntry = { path: string; kind: "directory" } | WorkspaceFileEntry;

export interface WorkspaceFilesResponse {
  entries: WorkspaceEntry[];
}

export interface WorkspaceFile extends WorkspaceFileEntry {
  content: string;
}

export interface WorkspaceFileQuery {
  path: string;
}

export interface WorkspaceSaveFileRequest {
  path: string;
  content: string;
  base_hash: string | null;
}

export interface WorkspaceDeleteFileRequest {
  path: string;
  base_hash: string;
}

export interface WorkspaceDeleteFileResponse {
  path: string;
  check: WorkspaceCheck;
}

export interface WorkspaceMoveFileRequest {
  from: string;
  to: string;
  base_hash: string;
}

export interface WorkspaceMoveFileResponse {
  from: string;
  file: WorkspaceFile;
}

export interface WorkspaceSendMessageRequest {
  text: string;
  request_id: string;
  skill_id?: string;
  refs?: string[];
}

export interface WorkspaceAccepted {
  run_id: string;
  message_id: string;
}

export interface WorkspaceAbortRequest {
  run_id: string;
}

export interface WorkspaceAbortResponse {
  run_id: string;
  status: "stopping";
}

export interface WorkspaceAnswerQuestionRequest {
  option_id: string;
  request_id: string;
}

export interface WorkspaceAdoptDeliveryRequest {
  force?: true;
}

export interface WorkspaceRequestChangesRequest {
  text: string;
  request_id: string;
}

export interface WorkspaceChangedFile {
  path: string;
  current_hash: string | null;
}

export interface WorkspaceSnapshot {
  id: string;
  delivery_id: string;
  created_at: string;
  files: WorkspaceFileVersion[];
  changed_since_delivery: WorkspaceChangedFile[];
}

export interface WorkspaceSnapshotsResponse {
  snapshots: WorkspaceSnapshot[];
}

export type WorkspaceDiffVersion =
  | "workspace"
  | `snapshot:${string}`
  | `run:${string}:before`
  | `run:${string}:after`
  | `change:${string}:before`
  | `change:${string}:after`;

export interface WorkspaceDiffQuery {
  path: string;
  base: WorkspaceDiffVersion;
  target: WorkspaceDiffVersion;
}

export interface WorkspaceDiffResponse {
  path: string;
  before_hash: string | null;
  after_hash: string | null;
  patch: string;
}

export interface WorkspaceRestoreFileRequest {
  path: string;
  base_hash: string | null;
}

export type WorkspaceAssembleBoardRequest = Record<string, never>;

export interface WorkspaceAssembleBoardResponse {
  file: WorkspaceFile | null;
  check: WorkspaceCheck;
}

export interface WorkspaceExportBoardQuery {
  snapshot_id?: string;
}

export interface WorkspaceExportBoardResponse {
  body: string;
  headers: {
    "Content-Type": "text/markdown; charset=utf-8";
    "Content-Disposition": string;
    "X-Reelloom-Stale": "true" | "false";
  };
}

export interface WorkspaceSkillsResponse {
  skills: { id: string; title: string; summary: string }[];
}

export type WorkspaceErrorResponse = { error: string } & (
  | { code: "version_conflict"; details: WorkspaceChangedFile | { changed: WorkspaceChangedFile[] } }
  | { code: "destination_exists"; details: WorkspaceChangedFile }
  | {
      code: "invalid_request" | "unauthorized" | "forbidden" | "path_denied" |
        "not_found" | "quota_exceeded" | "run_busy" | "run_not_active" |
        "card_closed" | "request_id_conflict" | "internal_error";
      details?: unknown;
    }
);

export type WorkspaceStopReason =
  | "stop" | "waiting_for_user" | "awaiting_review" | "aborted"
  | "max_turns" | "length" | "error" | "interrupted";

export interface WorkspaceEventData {
  run_started: { message_id: string; model: string };
  run_stopping: Record<string, never>;
  message: {
    id: string;
    role: "user" | "assistant";
    text: string;
    skill_id?: string;
    refs?: string[];
    question_id?: string;
    delivery_id?: string;
  };
  assistant_delta: { message_id: string; delta: string };
  tool: {
    step_id: string;
    tool: string;
    title: string;
    status: "running" | "succeeded" | "failed" | "cancelled";
    detail?: string;
    duration_ms?: number;
  };
  file_changed: {
    path: string;
    before_hash: string | null;
    after_hash: string | null;
    actor: "agent" | "user" | "system";
    change_id: string;
    step_id?: string;
  };
  validation: {
    scope: Stage | "brief" | "all";
    check: WorkspaceCheck;
    step_id?: string;
    change_id?: string;
  };
  question: { id: string; prompt: string; options: { id: string; label: string; description?: string }[] };
  question_answered: { id: string; option_id: string; message_id: string; next_run_id: string };
  delivery: {
    id: string;
    summary: string;
    files: WorkspaceDeliveryFile[];
    next_step?: string;
    storyboard?: { shot_count: number; duration_s: number };
  };
  delivery_decided:
    | { id: string; decision: "adopted"; snapshot_id: string; next_step?: string }
    | { id: string; decision: "changes_requested"; note: string; next_run_id: string };
  card_superseded: { kind: "question" | "delivery"; id: string };
  error: { code: string; message: string; step_id?: string };
  run_finished: { stop_reason: WorkspaceStopReason; duration_ms: number; turns: number };
}

export type WorkspaceEvent = {
  [Type in keyof WorkspaceEventData]: {
    seq: number;
    at: string;
    type: Type;
    run_id: string | null;
    data: WorkspaceEventData[Type];
  };
}[keyof WorkspaceEventData];

export interface WorkspaceTimelineResponse {
  events: WorkspaceEvent[];
  cursor: number;
}

export interface WorkspaceEventsRequest {
  query?: { after?: number };
  headers?: { "Last-Event-ID"?: string };
}
