import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ProjectDetail } from "@server/protocol";
import { ApiError, endpoints, queryKeys } from "@/lib/api";
import { countSuggestedFields, latestUserIdea } from "../lib/draft-answer";
import { briefDraftQuery, briefQuery } from "../lib/queries";

/** 起草入口：启动运行、完成刷新、预填最近点子。 */
export function useBriefDraft(
  projectId: string,
  project: ProjectDetail | null,
  onVersionChange: (version: number | null) => void,
) {
  const client = useQueryClient();
  const draftState = useQuery(briefDraftQuery(projectId));
  const timeline = useQuery({
    queryKey: queryKeys.timeline(projectId),
    queryFn: ({ signal }) => endpoints.projects.timeline(projectId, signal),
    enabled: Boolean(projectId),
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [draftNotice, setDraftNotice] = useState<number | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const prevRunning = useRef(project?.running ?? null);

  const start = useMutation({
    mutationFn: (idea: string) => endpoints.projects.brief.draft.start(projectId, idea),
    onSuccess: async () => {
      setStartError(null);
      setDialogOpen(false);
      await client.invalidateQueries({ queryKey: queryKeys.project(projectId) });
    },
    onError: (error) => {
      setStartError(error instanceof ApiError ? error.message : "起草启动失败");
    },
  });

  useEffect(() => {
    const prev = prevRunning.current;
    prevRunning.current = project?.running ?? null;
    if (prev?.purpose !== "brief_draft" || project?.running) return;
    const last = project?.last_run;
    if (last?.purpose !== "brief_draft" || last.stop_reason !== "brief_suggested") return;
    void (async () => {
      await client.invalidateQueries({ queryKey: queryKeys.brief(projectId) });
      await client.invalidateQueries({ queryKey: queryKeys.briefDraft(projectId) });
      await client.invalidateQueries({ queryKey: queryKeys.project(projectId) });
      const state = await client.fetchQuery(briefQuery(projectId));
      setDraftNotice(countSuggestedFields(state.brief));
      onVersionChange(null);
    })();
  }, [client, onVersionChange, project?.last_run, project?.running, projectId]);

  const running = Boolean(project?.running);
  const prefillIdea = latestUserIdea(timeline.data?.items ?? []);
  const questions = draftState.data?.latest?.questions ?? [];

  return {
    dialogOpen,
    setDialogOpen: (open: boolean) => {
      setDialogOpen(open);
      if (open) setStartError(null);
    },
    draftNotice,
    dismissDraftNotice: () => setDraftNotice(null),
    startError,
    running,
    submitting: start.isPending,
    prefillIdea,
    questions,
    startDraft: (idea: string) => start.mutate(idea),
    refreshDraft: () => client.invalidateQueries({ queryKey: queryKeys.briefDraft(projectId) }),
  };
}
