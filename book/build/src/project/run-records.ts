import { lstatSync, readdirSync } from "node:fs";
import { STAGES, type Stage } from "../contracts/index.js";
import type { RunRecordResponse, RunRecordSummary, RunRecordsResponse } from "../server/protocol.js";
import type { ProjectStore } from "./store.js";
import { assertId, containedPath } from "./paths.js";
import { TRACE_LIMITS, traceLines, truncateEvent } from "./trace-reader.js";
import { redactTrace } from "../server/trace-secrets.js";
import { HttpError } from "../server/http.js";

const object = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const numeric = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
const timestamp = (value: unknown) => typeof value === "string" && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
const validId = (value: unknown) => { try { if (typeof value === "string") { assertId(value); return value; } } catch { /* 不暴露非法元数据。 */ } return undefined; };

/** 不调用 sessionDir/readSessions：前者创建目录，后者无界读取整个日志。 */
export class RunRecords {
  constructor(private store: ProjectStore, private clean: (value: unknown) => unknown = value => value) {}

  private directory(projectId: string) {
    this.store.load(projectId);
    const directory = containedPath(this.store.projectDir(projectId), "sessions");
    try { if (!lstatSync(directory).isDirectory()) throw new Error("运行记录目录不可为符号链接或文件"); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
    return directory;
  }

  private file(directory: string, id: string) {
    assertId(id);
    const file = containedPath(directory, `${id}.jsonl`);
    try { if (!lstatSync(file).isFile()) throw new Error("运行记录必须为普通文件"); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new HttpError(404, "运行记录不存在");
      throw error;
    }
    return file;
  }

  list(projectId: string): RunRecordsResponse {
    const directory = this.directory(projectId);
    let names: string[];
    try { names = readdirSync(directory).filter(name => name.endsWith(".jsonl") && validId(name.slice(0, -6))); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return { records: [], truncated: false }; throw error; }
    const records = names.map(name => this.summary(directory, name.slice(0, -6)));
    records.sort((a, b) => b.started_at.localeCompare(a.started_at) || a.id.localeCompare(b.id));
    const result: RunRecordsResponse = { records: [], truncated: false };
    let bytes = 4096;
    for (const record of records) {
      const clean = this.clean(redactTrace(record)) as RunRecordSummary;
      bytes += Buffer.byteLength(JSON.stringify(clean)) + 1;
      if (bytes > TRACE_LIMITS.response_bytes) { result.truncated = true; break; }
      result.records.push(clean);
    }
    return result;
  }

  private summary(directory: string, id: string): RunRecordSummary {
    const file = this.file(directory, id), state = { truncated: false };
    const result: RunRecordSummary = { id, stage: null, started_at: lstatSync(file).mtime.toISOString(),
      duration_ms: null, stop_reason: null, turns: null, has_errors: false, scan_truncated: false };
    for (const row of traceLines(file, state)) {
      if (row.error) { result.has_errors = true; continue; }
      const entry = row.event!, data = object(entry.data), message = object(entry.message);
      if (entry.type === "session") result.started_at = timestamp(entry.timestamp) ?? result.started_at;
      if (entry.type === "custom") {
        if (["web_run", "stage_run_start", "stage_run_end"].includes(String(entry.customType)) && STAGES.includes(data.stage as Stage)) result.stage = data.stage as Stage;
        if (data.purpose === "diagnosis" || data.purpose === "brief_draft") { result.purpose = data.purpose; result.target_version = numeric(data.target_version) ?? undefined; }
        if (entry.customType === "web_run") {
          const runId = validId(data.run_id), threadId = validId(data.thread_id);
          if (runId) result.run_id = runId;
          if (threadId) result.thread_id = threadId;
        }
        if (entry.customType === "stage_run_start") result.started_at = timestamp(entry.timestamp) ?? result.started_at;
        if (entry.customType === "stage_run_end") {
          result.duration_ms = numeric(data.duration_ms); result.turns = numeric(data.turns);
          result.stop_reason = typeof data.stop_reason === "string" ? String(this.clean(redactTrace(data.stop_reason))).slice(0, 128) : null;
          if (Array.isArray(data.errors) && data.errors.length) result.has_errors = true;
          if (["model_error", "runtime_error", "interrupted"].includes(String(data.stop_reason))) result.has_errors = true;
        }
      }
      if (entry.isError === true || message.isError === true || message.stopReason === "error" || message.errorMessage) result.has_errors = true;
    }
    result.scan_truncated = state.truncated;
    return result;
  }

  read(projectId: string, id: string): RunRecordResponse {
    const file = this.file(this.directory(projectId), id), state = { truncated: false };
    const result: RunRecordResponse = { id, events: [], truncated: false, limits: TRACE_LIMITS };
    let bytes = 4096;
    for (const row of traceLines(file, state)) {
      const bounded = row.event ? { line: row.line, ...truncateEvent(this.clean(redactTrace(row.event)) as Record<string, unknown>) } : row;
      bytes += Buffer.byteLength(JSON.stringify(bounded)) + 1;
      if (bytes > TRACE_LIMITS.response_bytes || result.events.length >= TRACE_LIMITS.events) { result.truncated = true; break; }
      result.events.push(bounded);
      if (bounded.error === "line_too_large" || bounded.truncations?.length) result.truncated = true;
    }
    result.truncated ||= state.truncated;
    return result;
  }
}
