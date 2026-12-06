import type { RunRecordEvent } from "@server/protocol";
import { object, text } from "./event-content";

export type RunEventKind = "start" | "end" | "system" | "user" | "assistant" | "tool-result" | "error" | "other";
export type RunEventModel = {
  id: string;
  line: number;
  kind: RunEventKind;
  title: string;
  text?: string;
  value?: unknown;
  collapsed?: boolean;
  rejected?: boolean;
  warnings: string[];
  raw: RunRecordEvent;
};
const errors = { invalid_json: "这一行不是有效 JSON", invalid_event: "这一行不是事件对象", line_too_large: "这一行过大，未读取内容" };

/** 保留文件顺序与原始行号；一行开始事件可展开为边界和两种提示词。 */
export function eventModels(rows: RunRecordEvent[]): RunEventModel[] {
  return rows.flatMap(row => {
    const event = row.event ?? {};
    const warnings = (row.truncations ?? []).map(item => `内容已截断：${item.path || "/"}（原长度 ${item.original_length}）`);
    const make = (kind: RunEventKind, title: string, extra: Partial<RunEventModel> = {}): RunEventModel =>
      ({ id: `${row.line}:${kind}`, line: row.line, kind, title, warnings, raw: row, ...extra });
    if (row.error) return [make("error", `第 ${row.line} 行解析错误`, { text: errors[row.error] })];
    if (event.type === "run_start") {
      const { system_prompt, prompt, ...details } = event;
      return [
        make("start", "运行开始", { value: details }),
        ...(typeof system_prompt === "string" ? [make("system", "系统提示词", { text: system_prompt, collapsed: true })] : []),
        ...(typeof prompt === "string" ? [make("user", "用户提示", { text: prompt })] : []),
      ];
    }
    if (event.type === "run_end") {
      return [make("end", "运行结束", { value: event, text: Array.isArray(event.errors) ? event.errors.join("\n") : "" })];
    }
    if (event.type === "assistant") {
      return [make("assistant", "模型回复", { text: text(event.text), value: object(event.usage) })];
    }
    if (event.type === "tool") {
      const rejected = event.status === "failed";
      const status = rejected ? "被拒绝" : event.status === "cancelled" ? "已取消" : "成功";
      return [make("tool-result", `${String(event.name ?? "工具")} · ${status}`, {
        rejected, text: text(event.detail), value: event,
      })];
    }
    if (event.type === "compaction") return [make("other", "上下文压缩", { collapsed: true, value: event })];
    if (event.type === "compaction_error") return [make("error", "上下文压缩失败", { text: text(event.error) })];
    return [make("other", "其他事件", { collapsed: true, value: event })];
  });
}
