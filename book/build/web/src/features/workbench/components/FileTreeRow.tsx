import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  FilePlus,
  FileText,
  Folder,
  FolderOpen,
  Lock,
  MoreHorizontal,
} from "lucide-react";
import type { WorkspaceFileEntry } from "@server/protocol";
import { TreeRow } from "@/components/common/TreeRow";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { FileTabMode } from "../lib/file-tabs";
import type { FileTreeNode } from "../lib/file-tree";

export function FileTreeRow({
  node,
  depth,
  expanded,
  active,
  onToggleDir,
  onOpenFile,
  onCreateInDir,
  onRenameFile,
  onDeleteFile,
}: {
  node: FileTreeNode;
  depth: number;
  expanded: boolean;
  active: boolean;
  onToggleDir: (path: string) => void;
  onOpenFile: (path: string, mode?: FileTabMode) => void;
  onCreateInDir: (dirPath: string) => void;
  onRenameFile: (entry: WorkspaceFileEntry) => void;
  onDeleteFile: (entry: WorkspaceFileEntry) => void;
}) {
  const isDir = node.kind === "directory";
  const hasError = isDir ? node.hasError : node.entry.check.status === "error";
  const hasWarning = isDir ? node.hasWarning : node.entry.check.status === "warning";
  const isStale = isDir ? node.hasStale : node.entry.stale;
  const isChanged = isDir ? node.hasAgentChange : node.agentChanged;

  return (
    <TreeRow
      depth={depth}
      active={active}
      className="group min-h-list-row gap-1 pr-1 hover:bg-accent/60"
      data-tree-path={node.path}
    >
      <button
        type="button"
        onClick={() => (isDir ? onToggleDir(node.path) : onOpenFile(node.path))}
        aria-expanded={isDir ? expanded : undefined}
        aria-current={active ? "true" : undefined}
        className="flex min-w-0 flex-1 items-center gap-1.5 py-0.5 text-left outline-none"
      >
        {isDir ? (
          <>
            {expanded ? (
              <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            ) : (
              <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            )}
            {expanded ? (
              <FolderOpen className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            ) : (
              <Folder className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            )}
          </>
        ) : (
          <>
            <span className="w-3.5 shrink-0" aria-hidden />
            <FileText className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          </>
        )}
        <span
          title={node.name}
          className={cn("truncate", node.readOnly && "text-secondary-foreground")}
        >
          {node.name}
        </span>
      </button>

      <div className="flex shrink-0 items-center gap-1">
        {node.readOnly && !isDir && (
          <Lock className="size-3 text-muted-foreground" aria-label="只读" />
        )}
        {isChanged && !isDir && (
          <span className="rounded bg-info-subtle px-1 py-0.5 text-2xs leading-none text-info-text">
            已改
          </span>
        )}
        {isChanged && isDir && (
          <span className="size-1.5 rounded-full bg-info" title="本轮有改动" />
        )}
        {isStale && !isDir && (
          <span className="rounded bg-pending-subtle px-1 py-0.5 text-2xs leading-none text-pending-text">
            待重拼
          </span>
        )}
        {isStale && isDir && (
          <span className="size-1.5 rounded-full bg-warning" title="包含待重拼产物" />
        )}
        {hasError ? (
          <AlertCircle className="size-3 text-error-text" aria-label="校验错误" />
        ) : hasWarning ? (
          <AlertCircle className="size-3 text-pending-text" aria-label="校验警告" />
        ) : null}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`更多操作 ${node.name}`}
              className="hidden size-6 items-center justify-center rounded text-muted-foreground group-hover:flex group-focus-within:flex focus-visible:flex hover:bg-accent hover:text-foreground data-[state=open]:flex"
            >
              <MoreHorizontal className="size-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {isDir ? (
              <DropdownMenuItem
                disabled={node.readOnly}
                onClick={() => onCreateInDir(node.path)}
              >
                <FilePlus className="size-3.5" aria-hidden />
                <span>在此目录新建文件</span>
              </DropdownMenuItem>
            ) : (
              <>
                <DropdownMenuItem onClick={() => onOpenFile(node.path, "preview")}>
                  预览
                </DropdownMenuItem>
                {!node.readOnly && (
                  <DropdownMenuItem onClick={() => onOpenFile(node.path, "edit")}>
                    编辑
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => onOpenFile(node.path, "diff")}>
                  查看对比
                </DropdownMenuItem>
                {!node.readOnly && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => onRenameFile(node.entry)}>
                      重命名 / 移动
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => onDeleteFile(node.entry)}
                      className="text-destructive-text focus:text-destructive-text"
                    >
                      删除
                    </DropdownMenuItem>
                  </>
                )}
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </TreeRow>
  );
}
