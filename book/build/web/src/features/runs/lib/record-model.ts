import type { RunRecordResponse, RunRecordSummary } from "@server/protocol";
import { number, object } from "./event-content";

export type RecordSummaryModel = {
  model: string | null; startedAt: string | null;
  durationMs: number | null; turns: number | null; stopReason: string | null;
  tokens: number | null; input: number | null; output: number | null; warnings: string[];
};
/** 摘要优先读结束条目；缺失用量保持未知，避免把截断数据当完整结果。 */
export function recordModel(record: RunRecordResponse, summary?: RunRecordSummary): RecordSummaryModel {
  const data = object(record.events.find(row => row.event?.type === "run_start")?.event);
  const result = object([...record.events].reverse().find(row => row.event?.type === "run_end")?.event);
  const usage = object(result.usage);
  const messages = record.events.filter(row => row.event?.type === "assistant").map(row => object(row.event?.usage));
  const sum = (key: string) => {
    const values = messages.map(item => number(item[key])).filter((v): v is number => v !== null);
    return values.length ? values.reduce((a, b) => a + b, 0) : null;
  };
  return {
    model: typeof data.model === "string" ? data.model : null,
    startedAt: typeof data.at === "string" ? data.at : summary?.started_at ?? null,
    durationMs: number(result.duration_ms) ?? summary?.duration_ms ?? null,
    turns: number(result.turns) ?? summary?.turns ?? null,
    stopReason: typeof result.stop_reason === "string" ? result.stop_reason : summary?.stop_reason ?? null,
    tokens: number(usage.totalTokens) ?? sum("totalTokens"),
    input: number(usage.input) ?? sum("input"), output: number(usage.output) ?? sum("output"),
    warnings: [
      ...(record.truncated ? ["运行记录已截断，当前只显示部分内容。"] : []),
      ...(summary?.scan_truncated ? ["摘要扫描未覆盖完整文件，部分信息可能缺失。"] : []),
      ...(record.events.some(row => row.error) ? ["记录包含解析错误，请查看对应行。"] : []),
      ...(record.events.some(row => row.truncations?.length) ? ["部分事件内容已截断，详情中标明了位置。"] : []),
    ],
  };
}
