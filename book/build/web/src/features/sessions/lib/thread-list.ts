import type { ProjectDetail, ThreadSummary } from "../../../../../src/server/protocol.js";
import type { ProcessStatus } from "@/components/common/StatusIndicator";
import { formatLocalDateTime } from "@/lib/format/date-time";

export function projectStatus(project: ProjectDetail): ProcessStatus {
  const stages = Object.values(project.stages);
  if (project.running) return "running";
  if (stages.some(stage => stage.status === "pending_review")) return "pending_review";
  if (stages.some(stage => stage.status === "stale")) return "stale";
  return stages.every(stage => stage.status === "adopted") ? "adopted" : "ready";
}
export function filterProjectThreads(projects: ProjectDetail[], threads: Record<string, ThreadSummary[]>, search: string) {
  const query = search.trim().toLocaleLowerCase();
  return [...projects].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at)).flatMap(project => {
    const projectMatches = (project.title || "未命名项目").toLocaleLowerCase().includes(query);
    const children = (threads[project.id] ?? []).filter(thread => projectMatches || thread.title.toLocaleLowerCase().includes(query));
    return projectMatches || children.length ? [{ project, threads: children }] : [];
  });
}
export function threadTime(value: string, now = Date.now()): string {
  const delta = Math.max(0, now - Date.parse(value));
  if (!Number.isFinite(delta)) return formatLocalDateTime(value);
  if (delta < 60000) return "刚刚";
  if (delta < 3600000) return `${Math.floor(delta / 60000)}分钟前`;
  if (delta < 86400000) return `${Math.floor(delta / 3600000)}小时前`;
  if (delta < 2592000000) return `${Math.floor(delta / 86400000)}天前`;
  if (delta < 31536000000) return `${Math.floor(delta / 2592000000)}个月前`;
  return `${Math.floor(delta / 31536000000)}年前`;
}
