import type { RunRecordResponse, RunRecordSummary } from "../../src/server/protocol.js";

const startedAt = "2026-11-04T03:00:00Z";
export const recordSummary: RunRecordSummary = {
  id: "record", run_id: "record", stage: null,
  started_at: startedAt, duration_ms: 1234, turns: 3,
  stop_reason: "awaiting_review", has_errors: true, scan_truncated: false,
};
export const trace = (line: number, type: string, data: Record<string, unknown>) =>
  ({ line, event: { type, at: startedAt, ...data } });
export const recordDetail: RunRecordResponse = {
  id: recordSummary.id, truncated: false,
  limits: { field_chars: 16384, line_bytes: 1048576, scan_bytes: 16777216, response_bytes: 1048576, events: 2000, depth: 20, container_items: 100 },
  events: [
    trace(2, "run_start", { model: "offline/model", system_prompt: "默认隐藏的系统提示", prompt: "请完成剧本" }),
    trace(3, "assistant", { text: "先检查上游", usage: { input: 10, output: 5, totalTokens: 15 } }),
    trace(4, "tool", { name: "write_file", status: "failed", detail: "场次缺少标题" }),
    trace(5, "run_end", { duration_ms: 1234, turns: 3, stop_reason: "awaiting_review", errors: ["场次缺少标题"], usage: { input: 20, output: 10, totalTokens: 30 } }),
  ],
};
