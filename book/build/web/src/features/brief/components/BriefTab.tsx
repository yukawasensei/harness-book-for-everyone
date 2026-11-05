import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Brief, Stage } from "@contracts";
import type { StoredBrief } from "@contracts/brief";
import type { ProjectDetail } from "@server/protocol";
import { Alert } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import { endpoints, queryKeys } from "@/lib/api";
import { saveQuestionAnswer } from "../lib/draft-answer";
import { cloneBrief, emptyBrief, sanitizeBriefForSave } from "../lib/draft";
import { useBriefDraft } from "../hooks/use-brief-draft";
import { briefQuery, briefVersionQuery } from "../lib/queries";
import { BriefDraftDialog } from "./BriefDraftDialog";
import { BriefForm } from "./BriefForm";
import { BriefHeader } from "./BriefHeader";
import { BriefQuestions } from "./BriefQuestions";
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
    if (version != null && current != null && version !== current) return history.data?.brief ?? null;
    return state.data?.brief ?? null;
  }, [version, current, history.data, state.data?.brief]);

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
  const draftUi = useBriefDraft(projectId, project, onVersionChange);

  const isCurrent = viewing == null || viewing === current;
  const canEdit = isCurrent || current == null;

  useEffect(() => {
    if (!editing) setDraft(null);
  }, [editing, viewing]);

  // 尚无任何版本时直接进入表单，省掉再点「填写」。
  useEffect(() => {
    if (state.isLoading || state.error || current != null || editing || !canEdit) return;
    setSaveError(null);
    setSavedVersion(null);
    setDraft(cloneBrief(emptyBrief()));
    setEditing(true);
  }, [state.isLoading, state.error, current, editing, canEdit]);

  const save = useMutation({
    mutationFn: (body: StoredBrief) => endpoints.projects.brief.put(projectId, body),
    onSuccess: async (result) => {
      setSaveError(null);
      setEditing(false);
      setSavedVersion(result.current_version);
      onVersionChange(null);
      await client.invalidateQueries({ queryKey: queryKeys.brief(projectId) });
      await client.invalidateQueries({ queryKey: queryKeys.project(projectId) });
    },
    onError: (error) => {
      setSaveError(error instanceof Error ? error.message : "保存失败");
    },
  });

  const adoptAnswer = useMutation({
    mutationFn: ({ question, answer }: { question: string; answer: string }) =>
      saveQuestionAnswer(projectId, state.data?.brief ?? null, question, answer),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: queryKeys.brief(projectId) });
      await client.invalidateQueries({ queryKey: queryKeys.project(projectId) });
      onVersionChange(null);
    },
    onError: (error) => {
      setSaveError(error instanceof Error ? error.message : "采用失败");
    },
  });

  function startEdit() {
    setSaveError(null);
    setSavedVersion(null);
    setDraft(cloneBrief(brief ?? emptyBrief()));
    setEditing(true);
  }

  function saveDraft() {
    if (!draft) return;
    try {
      save.mutate(sanitizeBriefForSave(draft));
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "保存失败");
    }
  }

  if (state.error) {
    return <div className="p-3"><Alert variant="destructive">简报读取失败：{state.error.message}</Alert></div>;
  }
  if (state.isLoading) {
    return <div className="p-3"><Alert>正在读取项目简报…</Alert></div>;
  }

  const showQuestions = !editing && isCurrent && draftUi.questions.length > 0;

  return (
    <div className="flex h-full min-h-0 flex-col" aria-label="项目简报">
      <BriefHeader
        versions={state.data?.versions ?? []}
        version={version}
        currentVersion={current}
        editing={editing}
        canEdit={canEdit}
        saving={save.isPending}
        draftBusy={draftUi.running || draftUi.submitting}
        onVersionChange={onVersionChange}
        onEdit={startEdit}
        onCancel={() => {
          setSaveError(null);
          if (current == null) {
            setDraft(cloneBrief(emptyBrief()));
            return;
          }
          setEditing(false);
        }}
        onSave={saveDraft}
        onDraft={() => draftUi.setDialogOpen(true)}
      />
      {saveError && (
        <div className="px-3 pt-3"><Alert variant="destructive">{saveError}</Alert></div>
      )}
      {draftUi.draftNotice != null && (
        <div className="px-3 pt-3">
          <Alert variant="info">
            模型起草了 {draftUi.draftNotice} 个建议字段，确认前不会进入生成
            <button type="button" className="text-2xs ml-2 underline" onClick={draftUi.dismissDraftNotice}>
              关闭
            </button>
          </Alert>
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
      {showQuestions && (
        <BriefQuestions
          questions={draftUi.questions}
          brief={brief}
          disabled={draftUi.running || editing}
          adopting={adoptAnswer.isPending}
          onAdopt={(question, answer) => adoptAnswer.mutate({ question, answer })}
        />
      )}
      <ScrollArea className="min-h-0 flex-1">
        {editing && draft ? (
          <BriefForm value={draft} onChange={setDraft} />
        ) : brief ? (
          <BriefView brief={brief} bible={bible.data as import("@contracts").Bible | undefined}
            missingRequired={(isCurrent ? state.data : history.data)?.missing_required ?? []} />
        ) : null}
      </ScrollArea>
      <BriefDraftDialog
        open={draftUi.dialogOpen}
        onOpenChange={draftUi.setDialogOpen}
        initialIdea={draftUi.prefillIdea}
        busy={draftUi.running}
        submitting={draftUi.submitting}
        error={draftUi.startError}
        onSubmit={draftUi.startDraft}
      />
    </div>
  );
}
