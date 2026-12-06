import { ChevronDown, ChevronRight, Download, GitCompare, RotateCcw } from "lucide-react";
import type { WorkspaceDiffVersion, WorkspaceSnapshot } from "@server/protocol";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatLocalDateTime } from "@/lib/format/date-time";
import { isHiddenWorkspacePath, isReadOnlyWorkspacePath } from "../lib/file-tree";

export function SnapshotCard({
  snapshot,
  expanded,
  restoring,
  onToggleExpand,
  onCompareFile,
  onRequestRestore,
  onExportSnapshot,
}: {
  snapshot: WorkspaceSnapshot;
  expanded: boolean;
  restoring: boolean;
  onToggleExpand: () => void;
  onCompareFile: (path: string, base: WorkspaceDiffVersion) => void;
  onRequestRestore: (path: string) => void;
  onExportSnapshot: () => void;
}) {
  const visibleFiles = snapshot.files.filter(f => !isHiddenWorkspacePath(f.path));
  const hasCompiled = visibleFiles.some(f => f.path === "board/compiled/storyboard.md");

  return (
    <section className="space-y-2 rounded-lg border border-border bg-card p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <button
          type="button"
          onClick={onToggleExpand}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
        >
          {expanded ? (
            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          ) : (
            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          )}
          <div className="min-w-0">
            <div className="text-ui font-medium text-foreground">
              {formatLocalDateTime(snapshot.created_at)}
            </div>
            <div className="font-mono text-2xs text-muted-foreground">
              {snapshot.id.slice(0, 8)} · {visibleFiles.length} 个文件
            </div>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          {snapshot.changed_since_delivery.length > 0 && (
            <Badge variant="pending" className="text-xs">交稿后有改动</Badge>
          )}
          {hasCompiled && (
            <Button type="button" variant="outline" size="sm" onClick={onExportSnapshot} className="h-7 gap-1 px-2 text-xs">
              <Download className="size-3" aria-hidden />
              <span>导出分镜</span>
            </Button>
          )}
        </div>
      </div>

      {expanded && (
        <ul className="divide-y divide-border/60 border-t border-border/60 pt-1">
          {visibleFiles.map(file => {
            const readOnly = isReadOnlyWorkspacePath(file.path);
            return (
              <li key={file.path} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                <span className="min-w-0 flex-1 truncate font-mono text-foreground" title={file.path}>
                  {file.path}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onCompareFile(file.path, `snapshot:${snapshot.id}`)}
                    className="h-6 gap-1 px-2 text-xs"
                  >
                    <GitCompare className="size-3" aria-hidden />
                    <span>对比</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={readOnly || restoring}
                    title={readOnly ? "只读产物目录不可恢复，请重新拼装" : undefined}
                    onClick={() => onRequestRestore(file.path)}
                    className="h-6 gap-1 px-2 text-xs"
                  >
                    <RotateCcw className="size-3" aria-hidden />
                    <span>恢复</span>
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
