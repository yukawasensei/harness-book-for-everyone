import { FilePlus, Search, X } from "lucide-react";
import type { WorkspaceFileEntry } from "@server/protocol";
import { AgentOrb } from "@/components/common/AgentOrb";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { FileTabMode } from "../lib/file-tabs";
import {
  collectDirectoryPaths,
  filterFileTree,
  type FileTreeNode,
} from "../lib/file-tree";
import { FileTreeRow } from "./FileTreeRow";

export function FileTreePane({
  nodes,
  loading,
  errorMessage,
  activePath,
  query,
  onQueryChange,
  expanded,
  onToggleDir,
  onOpenFile,
  onNewFile,
  onRenameFile,
  onDeleteFile,
}: {
  nodes: readonly FileTreeNode[];
  loading: boolean;
  errorMessage?: string;
  activePath: string | null;
  query: string;
  onQueryChange: (query: string) => void;
  expanded: ReadonlySet<string>;
  onToggleDir: (path: string) => void;
  onOpenFile: (path: string, mode?: FileTabMode) => void;
  onNewFile: (initialDir?: string) => void;
  onRenameFile: (entry: WorkspaceFileEntry) => void;
  onDeleteFile: (entry: WorkspaceFileEntry) => void;
}) {
  const searching = query.trim().length > 0;
  const visibleNodes = searching ? filterFileTree(nodes, query) : nodes;
  const expandedDirs = searching ? new Set(collectDirectoryPaths(visibleNodes)) : expanded;

  const renderNodes = (items: readonly FileTreeNode[], depth: number) =>
    items.map(node => {
      const isExpanded = node.kind === "directory" && expandedDirs.has(node.path);
      return (
        <div key={node.path}>
          <FileTreeRow
            node={node}
            depth={depth}
            expanded={isExpanded}
            active={node.kind === "file" && node.path === activePath}
            onToggleDir={onToggleDir}
            onOpenFile={onOpenFile}
            onCreateInDir={dir => onNewFile(dir)}
            onRenameFile={onRenameFile}
            onDeleteFile={onDeleteFile}
          />
          {node.kind === "directory" && isExpanded && node.children.length > 0 && (
            <div role="group">{renderNodes(node.children, depth + 1)}</div>
          )}
        </div>
      );
    });

  return (
    <div className="flex h-full min-h-0 flex-col bg-sidebar text-sidebar-foreground" aria-label="文件树">
      <div className="flex shrink-0 items-center gap-1.5 border-b border-border/70 px-2 py-1.5">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={query}
            onChange={e => onQueryChange(e.target.value)}
            placeholder="搜索文件…"
            aria-label="搜索工作区文件"
            className="h-7 bg-background pl-7 pr-6 text-xs"
          />
          {query && (
            <button
              type="button"
              aria-label="清除搜索"
              onClick={() => onQueryChange("")}
              className="absolute top-1/2 right-1 flex size-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground"
            >
              <X className="size-3" />
            </button>
          )}
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7 shrink-0"
              aria-label="新建文件"
              onClick={() => onNewFile()}
            >
              <FilePlus className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>新建文件</TooltipContent>
        </Tooltip>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div role="tree" aria-label="工作区文件树" className="space-y-0.5 p-1.5">
          {loading ? (
            <div className="flex items-center gap-2 px-2 py-4 text-xs text-muted-foreground">
              <AgentOrb size="sm" />
              <span>正在读取文件…</span>
            </div>
          ) : errorMessage ? (
            <Alert variant="destructive">{errorMessage}</Alert>
          ) : visibleNodes.length === 0 ? (
            <p className="px-2 py-4 text-xs text-muted-foreground">
              {searching ? "未找到匹配文件" : "工作区暂无可展示文件"}
            </p>
          ) : (
            renderNodes(visibleNodes, 0)
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
