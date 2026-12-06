import { useState } from "react";
import { toast } from "sonner";
import type { WorkspaceDiffVersion, WorkspaceEntry, WorkspaceSnapshot } from "@server/protocol";
import { AgentOrb } from "@/components/common/AgentOrb";
import { Alert } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { isVersionConflict } from "@/lib/api/workspace-files";
import { useRestoreFileMutation } from "../hooks/use-workspace-files";
import { SnapshotCard } from "./SnapshotCard";

export function SnapshotPanel({
  projectId,
  open,
  onOpenChange,
  snapshots,
  loading,
  errorMessage,
  entries,
  onCompareFile,
  onExportSnapshot,
  onRestored,
}: {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  snapshots: readonly WorkspaceSnapshot[];
  loading: boolean;
  errorMessage?: string;
  entries: readonly WorkspaceEntry[];
  onCompareFile: (path: string, base: WorkspaceDiffVersion) => void;
  onExportSnapshot: (snapshotId: string) => void;
  onRestored?: (path: string) => void;
}) {
  const restoreMutation = useRestoreFileMutation(projectId);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmRestore, setConfirmRestore] = useState<{ snapshotId: string; path: string } | null>(null);

  const currentHashOf = (path: string): string | null => {
    const found = entries.find(e => e.kind === "file" && e.path === path);
    return found && found.kind === "file" ? found.hash : null;
  };

  async function runRestore(snapshotId: string, path: string, baseHash: string | null) {
    try {
      const restored = await restoreMutation.mutateAsync({
        snapshotId,
        body: { path, base_hash: baseHash },
      });
      onRestored?.(restored.path);
      setConfirmRestore(null);
      if (restored.check.status === "error") toast.warning(`已恢复 ${path}，但校验存在错误`);
      else toast.success(`已将 ${path} 恢复到该快照版本`);
    } catch (err) {
      toast.error(
        isVersionConflict(err)
          ? "恢复前工作区文件已被改动，请刷新后再试"
          : err instanceof Error ? err.message : "恢复失败",
      );
    }
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b border-border px-4 py-3.5">
            <SheetTitle className="text-base">项目快照</SheetTitle>
            <SheetDescription className="text-xs">
              每次“采用”交稿都会记录工作区快照，可与当前版本对比或单文件恢复。
            </SheetDescription>
          </SheetHeader>

          <ScrollArea className="min-h-0 flex-1 p-4">
            {loading ? (
              <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
                <AgentOrb size="sm" />
                <span>正在读取快照列表…</span>
              </div>
            ) : errorMessage ? (
              <Alert variant="destructive">{errorMessage}</Alert>
            ) : snapshots.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                暂无快照。在对话中点击“采用”交稿后会生成快照。
              </p>
            ) : (
              <div className="space-y-3">
                {snapshots.map(snap => (
                  <SnapshotCard
                    key={snap.id}
                    snapshot={snap}
                    expanded={expandedId === snap.id}
                    restoring={restoreMutation.isPending}
                    onToggleExpand={() => setExpandedId(expandedId === snap.id ? null : snap.id)}
                    onCompareFile={(path, base) => {
                      onCompareFile(path, base);
                      onOpenChange(false);
                    }}
                    onRequestRestore={path => setConfirmRestore({ snapshotId: snap.id, path })}
                    onExportSnapshot={() => onExportSnapshot(snap.id)}
                  />
                ))}
              </div>
            )}
          </ScrollArea>
        </SheetContent>
      </Sheet>

      <AlertDialog open={Boolean(confirmRestore)} onOpenChange={next => { if (!next) setConfirmRestore(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认恢复文件到快照版本？</AlertDialogTitle>
            <AlertDialogDescription>
              将把 <span className="font-mono text-foreground">{confirmRestore?.path}</span> 恢复到快照{" "}
              <span className="font-mono">{confirmRestore?.snapshotId.slice(0, 8)}</span> 的内容，并自动重新校验。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!confirmRestore) return;
                void runRestore(
                  confirmRestore.snapshotId,
                  confirmRestore.path,
                  currentHashOf(confirmRestore.path),
                );
              }}
            >
              确认恢复
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
