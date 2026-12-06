import type { WorkspaceProject } from "@server/protocol";
import { formatLocalDateTime } from "@/lib/format/date-time.js";

export type ProjectAttention = "running" | "waiting" | "none";
export type ProjectTimeGroupLabel = "今天" | "近 7 天" | "更早";

/** 左栏项目状态标记：运行中 > 待处理（有待答或待审卡）> 无。 */
export function projectAttention(project: WorkspaceProject): ProjectAttention {
  if (project.active_run !== null) return "running";
  if (project.attention === "question" || project.attention === "delivery") return "waiting";
  return "none";
}

export function filterProjects(projects: readonly WorkspaceProject[], search: string): WorkspaceProject[] {
  const query = search.trim().toLocaleLowerCase();
  return [...projects]
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
    .filter(project => !query || (project.title || "未命名项目").toLocaleLowerCase().includes(query));
}

/** 窄栏仅展示当前项目 + 最近 N 个项目，避免长列表杂乱。 */
export function collapsedRailProjects(
  projects: readonly WorkspaceProject[],
  selectedId: string,
  limit = 5,
): WorkspaceProject[] {
  const recent = projects.slice(0, limit);
  if (!selectedId) return recent;
  const selected = projects.find(project => project.id === selectedId);
  if (!selected || recent.some(project => project.id === selected.id)) return recent;
  return [selected, ...recent];
}

export function groupProjectsByTime(
  projects: readonly WorkspaceProject[],
  now = Date.now(),
): Array<{ label: ProjectTimeGroupLabel; projects: WorkspaceProject[] }> {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const todayStart = today.getTime();
  const sevenDaysStart = todayStart - 6 * 86_400_000;

  const buckets: Record<ProjectTimeGroupLabel, WorkspaceProject[]> = {
    "今天": [],
    "近 7 天": [],
    "更早": [],
  };

  for (const project of projects) {
    const ts = Date.parse(project.updated_at);
    if (!Number.isFinite(ts) || ts >= todayStart) buckets["今天"].push(project);
    else if (ts >= sevenDaysStart) buckets["近 7 天"].push(project);
    else buckets["更早"].push(project);
  }

  return (["今天", "近 7 天", "更早"] as const)
    .filter(label => buckets[label].length > 0)
    .map(label => ({ label, projects: buckets[label] }));
}

/** 左栏紧凑相对时间：刚刚 / 2m / 3h / 1d / 5d / 1w。 */
export function formatRelativeTime(value: string, now = Date.now()): string {
  const delta = Math.max(0, now - Date.parse(value));
  if (!Number.isFinite(delta)) return formatLocalDateTime(value);
  if (delta < 60_000) return "刚刚";
  if (delta < 3_600_000) return `${Math.floor(delta / 60_000)}m`;
  if (delta < 86_400_000) return `${Math.floor(delta / 3_600_000)}h`;
  if (delta < 604_800_000) return `${Math.floor(delta / 86_400_000)}d`;
  if (delta < 2_592_000_000) return `${Math.floor(delta / 604_800_000)}w`;
  if (delta < 31_536_000_000) return `${Math.floor(delta / 2_592_000_000)}mo`;
  return `${Math.floor(delta / 31_536_000_000)}y`;
}

const LEADING_DECORATION = /^[\s《》「」『』“”"'()（）[\]【】—–\-·•_#]+/;
const LEADING_ONE_CLASSIFIER = /^一[个位部段场只座封张条名种群篇则幕]/;

/** 收起左栏项目图标单字：跳过前导标点与常见“一+量词”前缀，避免“一”在方块中形似横杠。 */
export function projectMonogram(title: string): string {
  const stripped = title.trim().replace(LEADING_DECORATION, "");
  const afterQuantifier = stripped.replace(LEADING_ONE_CLASSIFIER, "").trim();
  const source = afterQuantifier || stripped;
  const first = Array.from(source)[0];
  if (!first) return "项";
  return /^[a-z]$/.test(first) ? first.toUpperCase() : first;
}
