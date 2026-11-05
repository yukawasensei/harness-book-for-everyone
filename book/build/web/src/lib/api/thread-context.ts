import type { ProjectEvent, TimelineItem } from "../../../../src/server/protocol.js";

// 工作台保持项目级实例；其现有运行/审阅调用在发请求时读取当前会话。
const selectedThreads = new Map<string, string>();
export function setProjectThread(projectId: string, threadId: string) {
  selectedThreads.set(projectId, threadId);
}
export function withProjectThread(path: string, data: unknown): unknown {
  const match = /^\/api\/projects\/([^/]+)\/(?:messages|stages\/[^/]+\/(?:run|adopt|discard|request-changes|reassemble|versions\/[1-9]\d*\/diagnosis))$/.exec(path);
  if (!match || !data || typeof data !== "object" || Array.isArray(data)) return data;
  return { thread_id: selectedThreads.get(decodeURIComponent(match[1])) ?? "main", ...data };
}
export function eventThreadId(event: ProjectEvent): string {
  if (event.thread_id) return event.thread_id;
  if (event.type === "timeline_item") return event.item.thread_id ?? "main";
  if (event.type === "run_started" || event.type === "run_ended") return event.run.thread_id ?? "main";
  return "main";
}
export function threadTimeline(items: TimelineItem[], threadId: string): TimelineItem[] {
  return items.filter(item => (item.thread_id ?? "main") === threadId);
}
