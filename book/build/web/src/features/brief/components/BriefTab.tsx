import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Brief, Stage } from "@contracts";
import type { ProjectDetail } from "@server/protocol";
import { Alert } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ApiError, endpoints, queryKeys } from "@/lib/api";
import { cloneBrief, emptyBrief, sanitizeBriefForSave } from "../lib/draft";
import { briefQuery, briefVersionQuery } from "../lib/queries";
import { BriefForm } from "./BriefForm";
import { BriefHeader } from "./BriefHeader";
import { BriefSaveNotice } from "./BriefSaveNotice";
import { BriefView } from "./BriefView";

export function BriefTab({
  projectId,
  project,
  version,
  runnableStages,
  onVersionChange,
  onOpenStage,
}: {
  projectId: string;
  project: ProjectDetail | null;
  version: number | null;
  runnableStages: readonly Stage[];
  onVersionChange: (version: number | null) => void;
  onOpenStage: (stage: Stage) => void;
}) {
  const client = useQueryClient();
  const state = useQuery(briefQuery(projectId));
  const current = state.data?.current_version ?? null;
  const viewing = version ?? current;
  const history = useQuery(briefVersionQuery(projectId, version, current));
  const brief = useMemo(() => {
    if (version != null && current != null && version !== current) return history.data ?? null;
    return state.data?.brief ?? null;
  }, [version, current, history.data, state.data?.brief]);

  /** 例外目标名称只从采用设定集解析。 */
  const bibleVersion = project?.stages.bible?.adopted_version ?? null;
  const bible = useQuery({
    queryKey: queryKeys.stageVersion(projectId, "bible", bibleVersion ?? 0),
    queryFn: ({ signal }) => endpoints.projects.stageVersion(projectId, "bible", bibleVersion!, signal),
    enabled: Boolean(projectId && bibleVersion != null),
  });

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Brief | null>(null);
  const [savedVersion, setSavedVersion] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const isCurrent = viewing == null || viewing === current;
  const canEdit = isCurrent || current == null;

  useEffect(() => {
    if (!editing) setDraft(null);
  }, [editing, viewing]);

  const save = useMutation({
    mutationFn: (body: Brief) => endpoints.projects.brief.put(projectId, body),
    onSuccess: async (result) => {
      setSaveError(null);
      setEditing(false);
      setSavedVersion(result.current_version);
      onVersionChange(null);
      await client.invalidateQueries({ queryKey: queryKeys.brief(projectId) });
      await client.invalidateQueries({ queryKey: queryKeys.project(projectId) });
    },
    onError: (error) => {
      setSaveError(error instanceof ApiError ? error.message : "保存失败");
    },
  });

  function startEdit() {
    setSaveError(null);
    setSavedVersion(null);
    setDraft(cloneBrief(brief ?? emptyBrief()));
    setEditing(true);
  }

  if (state.error) {
    return <div className="p-3"><Alert variant="destructive">简报读取失败：{state.error.message}</Alert></div>;
  }
  if (state.isLoading) {
    return <div className="p-3"><Alert>正在读取项目简报…</Alert></div>;
  }

  return (
    <div className="flex h-full min-h-0 flex-col" aria-label="项目简报">
      <BriefHeader
        versions={state.data?.versions ?? []}
        version={version}
        currentVersion={current}
        editing={editing}
        canEdit={canEdit}
        saving={save.isPending}
        onVersionChange={onVersionChange}
        onEdit={startEdit}
        onCancel={() => { setEditing(false); setSaveError(null); }}
        onSave={() => draft && save.mutate(sanitizeBriefForSave(draft))}
      />
      {saveError && (
        <div className="px-3 pt-3">
          <Alert variant="destructive">{saveError}</Alert>
        </div>
      )}
      {savedVersion != null && (
        <div className="px-3 pt-3">
          <BriefSaveNotice
            savedVersion={savedVersion}
            project={project}
            runnableStages={runnableStages}
            onOpenStage={onOpenStage}
            onDismiss={() => setSavedVersion(null)}
          />
        </div>
      )}
      <ScrollArea className="min-h-0 flex-1">
        {editing && draft ? (
          <BriefForm value={draft} onChange={setDraft} />
        ) : brief ? (
          <BriefView brief={brief} bible={bible.data as import("@contracts").Bible | undefined} />
        ) : (
          <div className="text-muted-foreground p-6 text-sm">尚未填写项目简报。点击上方「填写」开始。</div>
        )}
      </ScrollArea>
    </div>
  );
}
