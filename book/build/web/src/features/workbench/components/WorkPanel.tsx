import { useMemo, useState } from "react";
import { FolderOpen } from "lucide-react";
import { toast } from "sonner";
import type { WorkspaceFileEntry } from "@server/protocol";
import { Button } from "@/components/ui/button";
import { useWorkPanelState } from "../hooks/use-work-panel-state";
import {
  useAssembleBoardMutation,
  useExportBoardMutation,
  useTimelineEvents,
  useWorkspaceFiles,
  useWorkspaceSnapshots,
} from "../hooks/use-workspace-files";
import { downloadMarkdownFile } from "../lib/download";
import { buildFileTree, extractLatestRunChangedPaths } from "../lib/file-tree";
import { CreateFileDialog, MoveFileDialog } from "./FileActionDialogs";
import { DeleteFileDialog, UnsavedCloseDialog } from "./FileConfirmDialogs";
import { FilePane } from "./FilePane";
import { FileTabBar } from "./FileTabBar";
import { FileTreePane } from "./FileTreePane";
import { SnapshotPanel } from "./SnapshotPanel";

export type WorkPanelProps = {
  projectId: string;
};

export function WorkPanel({ projectId }: WorkPanelProps) {
  return <ProjectWorkPanel key={projectId} projectId={projectId} />;
}

function ProjectWorkPanel({ projectId }: WorkPanelProps) {
  const state = useWorkPanelState(projectId);
  const [snapshotsOpen, setSnapshotsOpen] = useState(false);
  const [createModal, setCreateModal] = useState<{ open: boolean; initialDir?: string; nonce: number }>({ open: false, nonce: 0 });
  const [moveEntry, setMoveEntry] = useState<WorkspaceFileEntry | null>(null);
  const [deleteEntry, setDeleteEntry] = useState<WorkspaceFileEntry | null>(null);

  const filesQuery = useWorkspaceFiles(projectId);
  const snapshotsQuery = useWorkspaceSnapshots(projectId);
  const timelineQuery = useTimelineEvents(projectId);
  const assembleMutation = useAssembleBoardMutation(projectId);
  const exportMutation = useExportBoardMutation(projectId);

  const entries = useMemo(() => filesQuery.data?.entries ?? [], [filesQuery.data?.entries]);
  const snapshots = useMemo(() => snapshotsQuery.data?.snapshots ?? [], [snapshotsQuery.data?.snapshots]);
  const events = timelineQuery.data?.events;
  const agentChanged = useMemo(() => extractLatestRunChangedPaths(events), [events]);
  const treeNodes = useMemo(() => buildFileTree(entries, agentChanged), [entries, agentChanged]);
  const entryMap = useMemo(() => {
    const map = new Map<string, WorkspaceFileEntry>();
    for (const item of entries) if (item.kind === "file") map.set(item.path, item);
    return map;
  }, [entries]);
  const hasStaleBoard = useMemo(() => entries.some(e => e.kind === "file" && e.stale), [entries]);
  const activeTab = state.tabsState.tabs.find(t => t.path === state.tabsState.activePath) ?? null;

  async function handleAssemble() {
    try {
      const res = await assembleMutation.mutateAsync();
      if (res.file) {
        toast.success("分镜拼装完成");
        state.openFile(res.file.path, "preview");
      } else {
        toast.error("校验未通过，未覆盖已有拼装产物");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "拼装失败");
    }
  }

  async function handleExport(snapshotId?: string) {
    try {
      const res = await exportMutation.mutateAsync(snapshotId);
      downloadMarkdownFile(res.body, res.filename);
      if (res.stale) toast.warning("已导出分镜，但当前产物标记为待重拼");
      else toast.success("已导出分镜 Markdown");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "导出失败");
    }
  }

  const treeElement = (
    <FileTreePane
      nodes={treeNodes}
      loading={filesQuery.isLoading}
      errorMessage={filesQuery.error instanceof Error ? filesQuery.error.message : undefined}
      activePath={state.tabsState.activePath}
      query={state.search}
      onQueryChange={state.setSearch}
      expanded={state.expandedDirs}
      onToggleDir={state.toggleDir}
      onOpenFile={(path, mode) => state.openFile(path, mode)}
      onNewFile={dir => setCreateModal(c => ({ open: true, initialDir: dir, nonce: c.nonce + 1 }))}
      onRenameFile={setMoveEntry}
      onDeleteFile={setDeleteEntry}
      onAssembleBoard={() => void handleAssemble()}
      assembling={assembleMutation.isPending}
      onExportBoard={() => void handleExport()}
      exporting={exportMutation.isPending}
      onOpenSnapshots={() => setSnapshotsOpen(true)}
      snapshotCount={snapshots.length}
      hasStaleBoard={hasStaleBoard}
    />
  );

  return (
    <div ref={state.containerRef} className="relative flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-background" aria-label="工作面板">
      <FileTabBar
        tabs={state.tabsState.tabs}
        activePath={state.tabsState.activePath}
        dirtyPaths={state.dirtyPaths}
        treeOpen={state.treeOpen}
        treeToggleRef={state.treeToggleRef}
        onToggleTree={() => state.setTreeOpen(o => !o)}
        onSelectTab={state.focusTab}
        onCloseTab={state.requestCloseTab}
        onOpenSnapshots={() => setSnapshotsOpen(true)}
        snapshotCount={snapshots.length}
      />

      <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
        {state.treeOpen && state.inlineTree && (
          <aside className="h-full w-60 shrink-0 overflow-hidden border-r border-border">{treeElement}</aside>
        )}
        {state.treeOpen && !state.inlineTree && (
          <aside
            ref={state.overlayRef}
            className="absolute inset-y-0 left-0 z-sticky h-full w-64 max-w-[85%] overflow-hidden border-r border-border shadow-popover"
          >
            {treeElement}
          </aside>
        )}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {activeTab ? (
            <FilePane
              key={activeTab.path}
              projectId={projectId}
              tab={activeTab}
              entry={entryMap.get(activeTab.path)}
              draft={state.drafts[activeTab.path]}
              snapshots={snapshots}
              events={events}
              onModeChange={(mode, diff) => state.setTabMode(activeTab.path, mode, diff)}
              onDraftChange={state.setDraft}
              onClearDraft={state.clearDraft}
              onAssembleBoard={() => void handleAssemble()}
              assembling={assembleMutation.isPending}
              onExportBoard={() => void handleExport()}
              exporting={exportMutation.isPending}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-muted-foreground">
              <FolderOpen className="size-8 opacity-40" aria-hidden />
              <p className="text-sm text-foreground">从左侧工作区文件树选择一个文件以预览、编辑或对比</p>
              {!state.treeOpen && (
                <Button type="button" variant="outline" size="sm" onClick={() => state.setTreeOpen(true)}>
                  打开文件树
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      <SnapshotPanel
        projectId={projectId}
        open={snapshotsOpen}
        onOpenChange={setSnapshotsOpen}
        snapshots={snapshots}
        loading={snapshotsQuery.isLoading}
        errorMessage={snapshotsQuery.error instanceof Error ? snapshotsQuery.error.message : undefined}
        entries={entries}
        onCompareFile={(path, base) => state.openFile(path, "diff", { base, target: "workspace" })}
        onExportSnapshot={snapId => void handleExport(snapId)}
        onRestored={state.clearDraft}
      />

      {createModal.open && (
        <CreateFileDialog
          key={createModal.nonce}
          projectId={projectId}
          initialDir={createModal.initialDir}
          open={createModal.open}
          onOpenChange={open => setCreateModal(c => ({ ...c, open }))}
          onCreated={path => state.openFile(path, "edit")}
        />
      )}
      <MoveFileDialog key={moveEntry?.path ?? "none"} projectId={projectId} entry={moveEntry} onOpenChange={open => { if (!open) setMoveEntry(null); }} onMoved={state.moveTabAndDraft} />
      <DeleteFileDialog projectId={projectId} entry={deleteEntry} onOpenChange={open => { if (!open) setDeleteEntry(null); }} onDeleted={state.forceCloseTab} />
      <UnsavedCloseDialog
        path={state.confirmClosePath}
        onCancel={() => state.setConfirmClosePath(null)}
        onDiscard={() => {
          if (!state.confirmClosePath) return;
          const target = state.confirmClosePath;
          state.setConfirmClosePath(null);
          state.forceCloseTab(target);
        }}
      />
    </div>
  );
}
