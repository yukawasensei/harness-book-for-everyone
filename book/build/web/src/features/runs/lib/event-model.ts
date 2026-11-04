import type { RunRecordEvent } from "@server/protocol";
import { object, text } from "./event-content";

export type RunEventKind = "start" | "end" | "system" | "user" | "assistant" | "tool-call" | "tool-result" | "error" | "other";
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
    const data = object(event.data);
    const warnings = (row.truncations ?? []).map(item => `内容已截断：${item.path || "/"}（原长度 ${item.original_length}）`);
    const make = (kind: RunEventKind, title: string, extra: Partial<RunEventModel> = {}): RunEventModel =>
      ({ id: `${row.line}:${kind}`, line: row.line, kind, title, warnings, raw: row, ...extra });
    if (row.error) return [make("error", `第 ${row.line} 行解析错误`, { text: errors[row.error] })];
    if (event.type === "custom" && event.customType === "stage_run_start") {
      return [make("start", "工序开始", { value: Object.fromEntries(Object.entries(data).filter(([key]) => !["system_prompt", "prompt"].includes(key))) }),
        ...(typeof data.system_prompt === "string" ? [make("system", "系统提示词", { text: data.system_prompt, collapsed: true })] : []),
        ...(typeof data.prompt === "string" ? [make("user", "用户提示", { text: data.prompt })] : [])];
    }
    if (event.type === "custom" && event.customType === "stage_run_end") {
      return [make("end", "工序结束", { value: data, text: text(data.errors) || (Array.isArray(data.errors) ? data.errors.join("\n") : "") })];
    }
    if (event.type === "message") {
      const message = object(event.message);
      if (message.role === "toolResult") {
        const details = object(message.details);
        const rejected = message.isError === true || details.ok === false || details.error != null;
        return [make("tool-result", `${String(message.toolName ?? "工具")} · ${rejected ? "被拒绝" : "成功"}`, {
          rejected, text: text(message.content) || text(details.error), value: message.details,
        })];
      }
      if (["user", "system", "assistant"].includes(String(message.role))) {
        const kind = message.role as "user" | "system" | "assistant";
        const body = text(message.content);
        const reply = body || message.errorMessage ? [make(kind, { user: "用户提示", system: "系统提示词", assistant: "模型回复" }[kind], {
          text: [body, text(message.errorMessage)].filter(Boolean).join("\n"), collapsed: kind === "system",
        })] : [];
        const calls = Array.isArray(message.content) ? message.content.flatMap((block, index) => {
          const call = object(block);
          return call.type === "toolCall" ? [make("tool-call", `工具调用 · ${String(call.name ?? "未知工具")}`, {
            id: `${row.line}:tool-call:${index}`, value: call.arguments, collapsed: true,
          })] : [];
        }) : [];
        if (reply.length || calls.length) return [...reply, ...calls];
      }
    }
    return [make("other", "其他事件", { collapsed: true, value: event })];
  });
}
