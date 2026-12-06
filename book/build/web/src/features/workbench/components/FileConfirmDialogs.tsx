import { toast } from "sonner";
import type { WorkspaceFileEntry } from "@server/protocol";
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
import { isVersionConflict } from "@/lib/api/workspace-files";
import { useDeleteFileMutation } from "../hooks/use-workspace-files";

export function DeleteFileDialog({
  projectId,
  entry,
  onOpenChange,
  onDeleted,
}: {
  projectId: string;
  entry: WorkspaceFileEntry | null;
  onOpenChange: (open: boolean) => void;
  onDeleted: (path: string) => void;
}) {
  const deleteMutation = useDeleteFileMutation(projectId);

  const handleConfirm = async () => {
    if (!entry) return;
    try {
      const res = await deleteMutation.mutateAsync({ path: entry.path, base_hash: entry.hash });
      if (res.check.status === "error") toast.warning(`已删除 ${res.path}，工作区校验存在错误`);
      else toast.success(`已删除 ${res.path}`);
      onOpenChange(false);
      onDeleted(res.path);
    } catch (err) {
      toast.error(
        isVersionConflict(err)
          ? "文件已被修改，请刷新后再删除"
          : err instanceof Error ? err.message : "删除失败",
      );
    }
  };

  return (
    <AlertDialog open={Boolean(entry)} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>确认删除文件？</AlertDialogTitle>
          <AlertDialogDescription>
            将从工作区删除 <span className="font-mono text-foreground">{entry?.path}</span>，并触发重新校验。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => void handleConfirm()}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            删除
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function UnsavedCloseDialog({
  path,
  onCancel,
  onDiscard,
}: {
  path: string | null;
  onCancel: () => void;
  onDiscard: () => void;
}) {
  return (
    <AlertDialog open={Boolean(path)} onOpenChange={open => { if (!open) onCancel(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>放弃未保存的修改？</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-mono text-foreground">{path}</span> 有未保存的编辑内容，关闭标签将丢弃这些修改。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onCancel}>继续编辑</AlertDialogCancel>
          <AlertDialogAction onClick={onDiscard}>放弃并关闭</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
