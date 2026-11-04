import type { RunRecordResponse, RunRecordSummary } from "../../src/server/protocol.js";
export const recordSummary: RunRecordSummary = {
  id: "sdk-record", run_id: "different-web-id", thread_id: "main", stage: "script",
  started_at: "2026-11-04T03:00:00Z", duration_ms: 1234, turns: 3,
  stop_reason: "draft_written", has_errors: true, scan_truncated: false,
};
export const custom = (line: number, customType: string, data: Record<string, unknown>) =>
  ({ line, event: { type: "custom", timestamp: "2026-11-04T03:00:00Z", customType, data } });
export const recordDetail: RunRecordResponse = {
  id: recordSummary.id, truncated: false,
  limits: { field_chars: 16384, line_bytes: 1048576, scan_bytes: 16777216, response_bytes: 1048576, events: 2000, depth: 20, container_items: 100 },
  events: [
    custom(2, "stage_run_start", { stage: "script", model: "offline/model", system_prompt: "默认隐藏的系统提示", prompt: "请完成剧本" }),
    { line: 3, event: { type: "message", message: { role: "assistant", content: [
      { type: "text", text: "先检查上游" }, { type: "toolCall", name: "write_scene", arguments: { scene: "S01" } },
    ], usage: { input: 10, output: 5, totalTokens: 15 } } } },
    { line: 4, event: { type: "message", message: { role: "toolResult", toolName: "write_scene", isError: true, content: [{ type: "text", text: "场次缺少标题" }] } } },
    custom(5, "stage_run_end", { duration_ms: 1234, turns: 3, stop_reason: "draft_written", errors: ["场次缺少标题"], usage: { input: 20, output: 10, totalTokens: 30 } }),
  ],
};
