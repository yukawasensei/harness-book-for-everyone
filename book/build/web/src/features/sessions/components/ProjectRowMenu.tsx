import { useRef, useState } from "react";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import type { WorkspaceProject } from "@server/protocol";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { formatApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

export function ProjectRowMenu({
  project,
  title,
  onRename,
  onDelete,
}: {
  project: WorkspaceProject;
  title: string;
  onRename: (id: string, nextTitle: string) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
}) {
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const lockRef = useRef(false);
  const running = project.active_run !== null;

  function openDialog(next: "rename" | "delete") {
    setDraft(title);
    setError("");
    setDialog(next);
  }

  async function runAction(action: () => Promise<void> | void) {
    if (lockRef.current) return;
    lockRef.current = true;
    setPending(true);
    setError("");
    try {
      await action();
      setDialog(null);
    } catch (err) {
      setError(formatApiError(err, "操作失败"));
    } finally {
      lockRef.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={triggerRef}
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`项目操作：${title}`}
            onClick={event => event.stopPropagation()}
            className={cn(
              "text-muted-foreground hover:text-foreground size-6 shrink-0 rounded-md opacity-0 transition-opacity duration-fast",
              "group-hover/row:opacity-100 group-focus-within/row:opacity-100 data-[state=open]:opacity-100",
              "[@media(hover:none)]:opacity-100 [@media(pointer:coarse)]:size-8",
            )}
          >
            <MoreHorizontal className="size-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="right" align="start" className="w-36 rounded-xl">
          <DropdownMenuItem
            className="gap-2"
            disabled={pending}
            onSelect={() => openDialog("rename")}
          >
            <Pencil className="size-3.5" />
            <span>重命名</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-destructive-text focus:text-destructive-text gap-2"
            disabled={pending}
            onSelect={() => openDialog("delete")}
          >
            <Trash2 className="size-3.5" />
            <span>删除</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={dialog === "rename"} onOpenChange={open => { if (!open && !lockRef.current) setDialog(null); }}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>重命名项目</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={event => {
              event.preventDefault();
              const trimmed = draft.trim();
              if (trimmed) void runAction(() => onRename(project.id, trimmed));
            }}
          >
            <Input
              aria-label="项目名称"
              maxLength={200}
              value={draft}
              onChange={event => setDraft(event.target.value)}
            />
            {error ? <p role="alert" className="text-destructive-text text-xs">{error}</p> : null}
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline" disabled={pending}>取消</Button>
              </DialogClose>
              <Button type="submit" loading={pending} disabled={!draft.trim()}>保存</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={dialog === "delete"} onOpenChange={open => { if (!open && !lockRef.current) setDialog(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除项目</AlertDialogTitle>
            <AlertDialogDescription>
              {running
                ? "该项目正在运行中，请先停止运行后再删除。"
                : `确定删除「${title}」吗？项目工作区文件将被移除，此操作不可撤销。`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error ? <p role="alert" className="text-destructive-text text-xs">{error}</p> : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>取消</AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              loading={pending}
              disabled={running}
              onClick={() => void runAction(() => onDelete(project.id))}
            >
              删除
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
