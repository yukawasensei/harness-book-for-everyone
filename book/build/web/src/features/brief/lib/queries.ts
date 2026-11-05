import type { Brief } from "@contracts";
import { endpoints } from "@/lib/api";

export type BriefState = {
  current_version: number | null;
  versions: number[];
  brief: Brief | null;
};

export const briefQueryKey = (projectId: string) => ["brief", projectId] as const;
export const briefVersionKey = (projectId: string, version: number) =>
  ["brief-version", projectId, version] as const;

export function briefQuery(projectId: string) {
  return {
    queryKey: briefQueryKey(projectId),
    queryFn: ({ signal }: { signal: AbortSignal }) => endpoints.projects.brief.get(projectId, signal),
    enabled: Boolean(projectId),
  };
}

export function briefVersionQuery(projectId: string, version: number | null, current: number | null) {
  const viewingHistory = version != null && current != null && version !== current;
  return {
    queryKey: briefVersionKey(projectId, version ?? 0),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      endpoints.projects.brief.version(projectId, version!, signal),
    enabled: Boolean(projectId) && viewingHistory,
  };
}
