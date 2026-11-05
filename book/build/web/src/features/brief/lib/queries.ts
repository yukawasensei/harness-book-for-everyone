import type { Brief } from "@contracts";
import { briefCompleteness } from "@contracts/brief";
import { endpoints, queryKeys } from "@/lib/api";
import { normalizeBrief } from "./normalize-brief";

export type BriefState = {
  current_version: number | null;
  versions: number[];
  brief: Brief | null;
  missing_required: string[];
};

export const briefQueryKey = (projectId: string) => queryKeys.brief(projectId);
export const briefVersionKey = (projectId: string, version: number) =>
  queryKeys.briefVersion(projectId, version);

export function briefQuery(projectId: string) {
  return {
    queryKey: briefQueryKey(projectId),
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      const data = await endpoints.projects.brief.get(projectId, signal);
      return {
        ...data,
        brief: data.brief ? normalizeBrief(data.brief) : null,
      } satisfies BriefState;
    },
    enabled: Boolean(projectId),
  };
}

export function briefVersionQuery(projectId: string, version: number | null, current: number | null) {
  const viewingHistory = version != null && current != null && version !== current;
  return {
    queryKey: briefVersionKey(projectId, version ?? 0),
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      const raw = await endpoints.projects.brief.version(projectId, version!, signal);
      return { brief: normalizeBrief(raw), missing_required: briefCompleteness(raw) };
    },
    enabled: Boolean(projectId) && viewingHistory,
  };
}

export function briefDraftQuery(projectId: string) {
  return {
    queryKey: queryKeys.briefDraft(projectId),
    queryFn: ({ signal }: { signal: AbortSignal }) => endpoints.projects.brief.draft.get(projectId, signal),
    enabled: Boolean(projectId),
  };
}
