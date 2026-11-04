import type { ProjectEvent } from "../../../../../src/server/protocol.js";
import { eventThreadId } from "@/lib/api";
import { appendEvent, type TimelineRow } from "../lib/append-event";

/** 共享项目状态与独立会话流：其他会话的结束事件不能清空当前流。 */
export function updateThreadRows(current: TimelineRow[], event: ProjectEvent, threadId: string): TimelineRow[] {
  if (event.type === "project_state") return event.project.running ? current : [];
  if (eventThreadId(event) !== threadId) return current;
  if (event.type === "run_started") return appendEvent([], event);
  if (event.type === "run_ended") return [];
  if (event.type === "timeline_item") return current;
  return appendEvent(current, event);
}
