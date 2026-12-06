import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import type { WorkspaceFileEntry } from "@server/protocol";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { isDestinationExists, isVersionConflict } from "@/lib/api/workspace-files";
import { useMoveFileMutation, useSaveFileMutation } from "../hooks/use-workspace-files";
import { validateWorkspacePath } from "../lib/file-tree";

export function CreateFileDialog({
  projectId,
  initialDir,
  open,
  onOpenChange,
  onCreated,
}: {
  projectId: string;
  initialDir?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (path: string) => void;
}) {
  const [path, setPath] = useState(initialDir ? `${initialDir}/` : "");
  const [error, setError] = useState<string | null>(null);
  const saveMutation = useSaveFileMutation(projectId);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = path.trim();
    const invalid = validateWorkspacePath(cleaned);
    if (invalid) { setError(invalid); return; }
    setError(null);
    try {
      const created = await saveMutation.mutateAsync({ path: cleaned, content: "", base_hash: null });
      toast.success(`已创建 ${created.path}`);
      onOpenChange(false);
      onCreated(created.path);
    } catch (err) {
      setError(
        isVersionConflict(err)
          ? "该路径已存在文件"
          : err instanceof Error ? err.message : "创建文件失败",
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>新建工作区文件</DialogTitle>
            <DialogDescription>请输入相对工作区根目录的路径（例如 script/S03.md 或 notes.md）。</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Input
              autoFocus
              value={path}
              onChange={e => { setPath(e.target.value); setError(null); }}
              placeholder="例如 notes/ideas.md"
              aria-label="新文件路径"
            />
            {error && <p className="text-xs text-error-text">{error}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
            <Button type="submit" loading={saveMutation.isPending}>创建</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function MoveFileDialog({
  projectId,
  entry,
  onOpenChange,
  onMoved,
}: {
  projectId: string;
  entry: WorkspaceFileEntry | null;
  onOpenChange: (open: boolean) => void;
  onMoved: (from: string, to: string) => void;
}) {
  const [target, setTarget] = useState(entry?.path ?? "");
  const [error, setError] = useState<string | null>(null);
  const moveMutation = useMoveFileMutation(projectId);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!entry) return;
    const cleaned = target.trim();
    if (cleaned === entry.path) { onOpenChange(false); return; }
    const invalid = validateWorkspacePath(cleaned);
    if (invalid) { setError(invalid); return; }
    setError(null);
    try {
      const res = await moveMutation.mutateAsync({ from: entry.path, to: cleaned, base_hash: entry.hash });
      toast.success(`已移动到 ${res.file.path}`);
      onOpenChange(false);
      onMoved(res.from, res.file.path);
    } catch (err) {
      if (isDestinationExists(err)) setError("目标路径已存在文件");
      else if (isVersionConflict(err)) setError("原文件已被修改，请刷新后再试");
      else setError(err instanceof Error ? err.message : "移动文件失败");
    }
  };

  return (
    <Dialog open={Boolean(entry)} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>重命名 / 移动文件</DialogTitle>
            <DialogDescription>原路径：<span className="font-mono text-foreground">{entry?.path}</span></DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Input
              autoFocus
              value={target}
              onChange={e => { setTarget(e.target.value); setError(null); }}
              aria-label="目标文件路径"
            />
            {error && <p className="text-xs text-error-text">{error}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
            <Button type="submit" loading={moveMutation.isPending}>确认</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
