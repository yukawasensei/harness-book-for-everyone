import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import type { ProcessStatus } from "@/components/common/StatusIndicator";
import { formatLocalDateTime } from "@/lib/format/date-time";

export type ProjectAttention = "running" | "waiting" | "none";

export function projectStatus(project: ProjectDetail): ProcessStatus {
  const stages = Object.values(project.stages);
  if (project.running) return "running";
  if (stages.some(stage => stage.status === "pending_review")) return "pending_review";
  if (stages.some(stage => stage.status === "stale")) return "stale";
  return stages.every(stage => stage.status === "adopted") ? "adopted" : "ready";
}

/** 当前方向集已提出且用户尚未选定/跳过。 */
export function isAwaitingDirection(project: ProjectDetail): boolean {
  const state = project.directions;
  if (!state?.current_version) return false;
  const choice = state.selection;
  return !choice || choice.direction_set !== state.current_version;
}

/** 左栏右侧标记：运行中 > 待审阅/待选方向 > 无。 */
export function projectAttention(project: ProjectDetail): ProjectAttention {
  if (project.running) return "running";
  if (Object.values(project.stages).some(stage => stage.status === "pending_review")) return "waiting";
  if (isAwaitingDirection(project)) return "waiting";
  return "none";
}

export function filterProjects(projects: ProjectDetail[], search: string) {
  const query = search.trim().toLocaleLowerCase();
  return [...projects]
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
    .filter(project => !query || (project.title || "未命名项目").toLocaleLowerCase().includes(query));
}

/** 窄栏仅展示当前项目 + 最近 N 个项目，避免长列表杂乱。 */
export function collapsedRailProjects(projects: ProjectDetail[], selectedId: string, limit = 5): ProjectDetail[] {
  const recent = projects.slice(0, limit);
  if (!selectedId) return recent;
  const selected = projects.find(p => p.id === selectedId);
  if (!selected || recent.some(p => p.id === selected.id)) return recent;
  return [selected, ...recent];
}

export type ProjectTimeGroupLabel = "今天" | "本周" | "更早";

export function groupProjectsByTime(
  projects: ProjectDetail[],
  now = Date.now(),
): Array<{ label: ProjectTimeGroupLabel; projects: ProjectDetail[] }> {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const todayStart = today.getTime();
  const weekStart = todayStart - 6 * 86400000;

  const buckets: Record<ProjectTimeGroupLabel, ProjectDetail[]> = {
    "今天": [],
    "本周": [],
    "更早": [],
  };

  for (const project of projects) {
    const ts = Date.parse(project.updated_at);
    if (!Number.isFinite(ts) || ts >= todayStart) buckets["今天"].push(project);
    else if (ts >= weekStart) buckets["本周"].push(project);
    else buckets["更早"].push(project);
  }

  return (["今天", "本周", "更早"] as const)
    .filter(label => buckets[label].length > 0)
    .map(label => ({ label, projects: buckets[label] }));
}

/** 左栏紧凑相对时间：2m / 3h / 1d / 5d / 1w。 */
export function threadTime(value: string, now = Date.now()): string {
  const delta = Math.max(0, now - Date.parse(value));
  if (!Number.isFinite(delta)) return formatLocalDateTime(value);
  if (delta < 60000) return "刚刚";
  if (delta < 3600000) return `${Math.floor(delta / 60000)}m`;
  if (delta < 86400000) return `${Math.floor(delta / 3600000)}h`;
  if (delta < 604800000) return `${Math.floor(delta / 86400000)}d`;
  if (delta < 2592000000) return `${Math.floor(delta / 604800000)}w`;
  if (delta < 31536000000) return `${Math.floor(delta / 2592000000)}mo`;
  return `${Math.floor(delta / 31536000000)}y`;
}
