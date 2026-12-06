import { Download, Layers, Lock, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { FileTabMode } from "../lib/file-tabs";

export function FilePaneHeader({
  path,
  readOnly,
  stale,
  dirty,
  hasConflict,
  mode,
  saving,
  assembling,
  exporting,
  onModeChange,
  onSave,
  onAssembleBoard,
  onExportBoard,
}: {
  path: string;
  readOnly: boolean;
  stale: boolean;
  dirty: boolean;
  hasConflict: boolean;
  mode: FileTabMode;
  saving: boolean;
  assembling: boolean;
  exporting: boolean;
  onModeChange: (mode: FileTabMode) => void;
  onSave: () => void;
  onAssembleBoard: () => void;
  onExportBoard: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-background px-3 py-1.5">
      <div className="flex min-w-0 items-center gap-2">
        <span className="truncate font-mono text-xs text-secondary-foreground" title={path}>
          {path}
        </span>
        {readOnly && (
          <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-2xs text-muted-foreground">
            <Lock className="size-3" aria-hidden />
            只读
          </span>
        )}
        {stale && (
          <span className="rounded bg-pending-subtle px-1.5 py-0.5 text-2xs text-pending-text">
            待重拼
          </span>
        )}
        {dirty && (
          <span className="rounded bg-warning-subtle px-1.5 py-0.5 text-2xs text-warning-text">
            未保存
          </span>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {path.startsWith("board/") && (
          <Button type="button" variant="outline" size="sm" disabled={assembling} onClick={onAssembleBoard} className="h-7 gap-1 px-2 text-xs">
            <Layers className="size-3.5" aria-hidden />
            <span>{assembling ? "拼装中…" : "拼装分镜"}</span>
          </Button>
        )}
        {path.startsWith("board/compiled/") && (
          <Button type="button" variant="outline" size="sm" disabled={exporting} onClick={onExportBoard} className="h-7 gap-1 px-2 text-xs">
            <Download className="size-3.5" aria-hidden />
            <span>导出</span>
          </Button>
        )}

        <div className="inline-flex items-center rounded-md border border-border bg-muted/40 p-0.5" role="group" aria-label="视图模式">
          {(["preview", "edit", "diff"] as const).map(item => {
            const disabled = item === "edit" && readOnly;
            const label = item === "preview" ? "预览" : item === "edit" ? "编辑" : "对比";
            return (
              <button
                key={item}
                type="button"
                disabled={disabled}
                onClick={() => onModeChange(item)}
                className={cn(
                  "rounded px-2 py-0.5 text-xs transition-colors duration-fast disabled:pointer-events-none disabled:opacity-40",
                  mode === item
                    ? "bg-paper font-medium text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>

        {mode === "edit" && !readOnly && (
          <Button
            type="button"
            size="sm"
            loading={saving}
            disabled={!dirty && !hasConflict}
            title="保存 (Ctrl/Cmd+S)"
            onClick={onSave}
            className={cn(
              "h-7 gap-1 px-2.5 text-xs",
              !saving &&
                "disabled:border disabled:border-border/80 disabled:bg-muted disabled:text-muted-foreground/60 disabled:opacity-100 disabled:shadow-none",
            )}
          >
            <Save className="size-3.5" aria-hidden />
            <span>保存</span>
          </Button>
        )}
      </div>
    </div>
  );
}
