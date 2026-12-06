import { useState } from "react";
import { toast } from "sonner";
import type {
  WorkspaceDiffVersion,
  WorkspaceEvent,
  WorkspaceFileEntry,
  WorkspaceSnapshot,
} from "@server/protocol";
import { AgentOrb } from "@/components/common/AgentOrb";
import { Alert } from "@/components/ui/alert";
import { WorkspaceFilePreview } from "@/features/artifacts";
import { useSaveFileMutation, useWorkspaceFile } from "../hooks/use-workspace-files";
import type { FileTab, FileTabMode } from "../lib/file-tabs";
import { isReadOnlyWorkspacePath } from "../lib/file-tree";
import {
  buildConflictState,
  isDraftDirty,
  resolveOverwritePayload,
  type SaveConflict,
} from "../lib/save-conflict";
import { FileDiffView } from "./FileDiffView";
import { FilePaneHeader } from "./FilePaneHeader";
import { MarkdownEditor } from "./MarkdownEditor";
import { SaveConflictBanner } from "./SaveConflictBanner";
import { ValidationPanel } from "./ValidationPanel";

export interface FileDraft {
  content: string;
  baseHash: string | null;
}

export function FilePane({
  projectId,
  tab,
  entry,
  draft,
  snapshots,
  events,
  onModeChange,
  onDraftChange,
  onClearDraft,
  onAssembleBoard,
  assembling,
  onExportBoard,
  exporting,
}: {
  projectId: string;
  tab: FileTab;
  entry?: WorkspaceFileEntry;
  draft?: FileDraft;
  snapshots: readonly WorkspaceSnapshot[];
  events: readonly WorkspaceEvent[] | undefined;
  onModeChange: (mode: FileTabMode, diff?: { base?: WorkspaceDiffVersion; target?: WorkspaceDiffVersion }) => void;
  onDraftChange: (path: string, content: string, baseHash: string | null) => void;
  onClearDraft: (path: string) => void;
  onAssembleBoard: () => void;
  assembling: boolean;
  onExportBoard: () => void;
  exporting: boolean;
}) {
  const fileQuery = useWorkspaceFile(projectId, tab.path);
  const saveMutation = useSaveFileMutation(projectId);
  const [conflict, setConflict] = useState<SaveConflict | null>(null);
  const [jumpTarget, setJumpTarget] = useState<{ line: number; nonce: number } | null>(null);

  const serverFile = fileQuery.data;
  const readOnly = Boolean(serverFile?.read_only ?? entry?.read_only ?? isReadOnlyWorkspacePath(tab.path));
  const effectiveContent = draft?.content ?? serverFile?.content ?? "";
  const effectiveBaseHash = draft ? draft.baseHash : (serverFile?.hash ?? entry?.hash ?? null);
  const dirty = serverFile ? isDraftDirty(draft?.content, serverFile.content) : Boolean(draft);
  const backgroundUpdated = Boolean(dirty && serverFile && draft && draft.baseHash !== serverFile.hash && !conflict);
  const check = serverFile?.check ?? entry?.check ?? { status: "unchecked" as const, issues: [] };
  const stale = serverFile?.stale ?? entry?.stale ?? false;
  const effectiveMode: FileTabMode = readOnly && tab.mode === "edit" ? "preview" : tab.mode;

  async function submitSave(payload: { path: string; content: string; base_hash: string | null }) {
    try {
      const saved = await saveMutation.mutateAsync(payload);
      onClearDraft(tab.path);
      setConflict(null);
      if (saved.check.status === "error") toast.error("文件已保存，但校验存在错误");
      else if (saved.check.status === "warning") toast.warning("文件已保存，校验有警告");
      else toast.success("文件已保存");
    } catch (err) {
      const nextConflict = buildConflictState(err, payload.path, payload.base_hash, payload.content);
      if (nextConflict) {
        setConflict(nextConflict);
        void fileQuery.refetch();
        return;
      }
      toast.error(err instanceof Error ? err.message : "保存失败");
    }
  }

  const handleSave = () => {
    if (readOnly || saveMutation.isPending) return;
    void submitSave({ path: tab.path, content: effectiveContent, base_hash: effectiveBaseHash });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <FilePaneHeader
        path={tab.path}
        readOnly={readOnly}
        stale={stale}
        dirty={dirty}
        hasConflict={Boolean(conflict)}
        mode={effectiveMode}
        saving={saveMutation.isPending}
        assembling={assembling}
        exporting={exporting}
        onModeChange={mode => onModeChange(mode)}
        onSave={handleSave}
        onAssembleBoard={onAssembleBoard}
        onExportBoard={onExportBoard}
      />

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-desk/35 p-3 sm:p-4">
        {conflict && conflict.path === tab.path && (
          <SaveConflictBanner
            conflict={conflict}
            latestServerContent={serverFile?.content}
            saving={saveMutation.isPending}
            onDiscard={() => { onClearDraft(tab.path); setConflict(null); void fileQuery.refetch(); }}
            onOverwrite={() => void submitSave(resolveOverwritePayload(conflict))}
          />
        )}

        {backgroundUpdated && (
          <Alert variant="info">工作区文件已在后台更新；继续保存时可先查看对比或覆盖。</Alert>
        )}

        {fileQuery.isLoading && !serverFile && effectiveMode !== "diff" ? (
          <div className="flex items-center gap-2 p-4 text-xs text-muted-foreground">
            <AgentOrb size="sm" />
            <span>正在加载文件内容…</span>
          </div>
        ) : fileQuery.error && effectiveMode !== "diff" ? (
          <Alert variant="destructive">
            {fileQuery.error instanceof Error ? fileQuery.error.message : "读取文件失败"}
          </Alert>
        ) : effectiveMode === "preview" ? (
          <WorkspaceFilePreview
            path={tab.path}
            content={effectiveContent}
            stale={stale}
            onAssemble={onAssembleBoard}
            assembling={assembling}
            onExport={onExportBoard}
          />
        ) : effectiveMode === "edit" ? (
          <MarkdownEditor
            value={effectiveContent}
            readOnly={readOnly}
            jumpTarget={jumpTarget}
            onChange={next => {
              if (serverFile && next === serverFile.content && effectiveBaseHash === serverFile.hash) {
                onClearDraft(tab.path);
              } else {
                onDraftChange(tab.path, next, effectiveBaseHash);
              }
            }}
            onSave={handleSave}
          />
        ) : (
          <FileDiffView
            projectId={projectId}
            path={tab.path}
            explicitBase={tab.diffBase}
            explicitTarget={tab.diffTarget}
            snapshots={snapshots}
            events={events}
            onChangePair={(base, target) => onModeChange("diff", { base, target })}
          />
        )}
      </div>

      <ValidationPanel
        check={check}
        onJumpToLine={readOnly ? undefined : line => {
          if (effectiveMode !== "edit") onModeChange("edit");
          setJumpTarget(curr => ({ line, nonce: (curr?.nonce ?? 0) + 1 }));
        }}
      />
    </div>
  );
}
