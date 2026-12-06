import { missing, type ProjectWorkspace } from "../agent-v2/project.js";
import { optional } from "../agent-v2/history.js";
import { traceLines, TRACE_LIMITS, truncateEvent } from "./trace-reader.js";
import { redactTrace } from "../server/trace-secrets.js";
import type { RunRecordResponse, RunRecordsResponse, RunRecordSummary } from "../server/protocol.js";

export class RunRecords {
  constructor(private project: ProjectWorkspace) {}

  list(): RunRecordsResponse {
    const found = new Map<string, RunRecordSummary>();
    for (const event of this.project.history.events) {
      const id = event.run_id;
      if (!id) continue;
      if (event.type === "run_started") {
        found.set(id, { id, run_id: id, stage: null, started_at: event.at, duration_ms: null,
          stop_reason: null, turns: null, has_errors: false, scan_truncated: false });
      } else {
        const record = found.get(id);
        if (!record) continue;
        if (event.type === "run_finished") {
          const { stop_reason, duration_ms, turns } = event.data;
          Object.assign(record, { stop_reason, duration_ms, turns });
          if (["error", "length", "interrupted"].includes(stop_reason)) record.has_errors = true;
        } else if (event.type === "error" || event.type === "tool" && event.data.status === "failed") {
          record.has_errors = true;
        }
      }
    }
    const records: RunRecordSummary[] = [];
    let bytes = 4096;
    for (const value of [...found.values()].reverse()) {
      bytes += Buffer.byteLength(JSON.stringify(value)) + 1;
      if (bytes > TRACE_LIMITS.response_bytes) return { records, truncated: true };
      records.push(value);
    }
    return { records, truncated: false };
  }

  read(id: string): RunRecordResponse {
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id) || !this.project.history.events.some(event => event.type === "run_started" && event.run_id === id))
      missing("运行记录不存在");
    const path = this.project.workspace.systemPath(`runs/${id}.jsonl`);
    const state = { truncated: false };
    const result: RunRecordResponse = { id, events: [], compactions: [], truncated: false, limits: TRACE_LIMITS };
    let bytes = 4096;
    optional(() => {
      for (const row of traceLines(path, state)) {
        const bounded = row.event ? { line: row.line, ...truncateEvent(redactTrace(row.event) as Record<string, unknown>) } : row;
        bytes += Buffer.byteLength(JSON.stringify(bounded)) + 1;
        if (bytes > TRACE_LIMITS.response_bytes || result.events.length >= TRACE_LIMITS.events) { result.truncated = true; break; }
        result.events.push(bounded);
        if (bounded.error === "line_too_large" || bounded.truncations?.length) result.truncated = true;
        if (row.event?.type === "compaction") {
          const { turn, tokens_before, tokens_after } = row.event;
          if (typeof turn === "number" && typeof tokens_before === "number" && typeof tokens_after === "number")
            result.compactions!.push({ turn, tokens_before, tokens_after });
        }
      }
    });
    result.truncated ||= state.truncated;
    return result;
  }
}
