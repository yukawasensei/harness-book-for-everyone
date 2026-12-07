import { ChevronRight, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PendingDeliveryCard } from "../lib/aggregate-timeline";
import type { OpenFileTabRequest } from "../lib/labels";

export function DeliveryFileList({
  files,
  expanded,
  onToggle,
  onOpenFileTab,
}: {
  files: PendingDeliveryCard["files"];
  expanded: boolean;
  onToggle: () => void;
  onOpenFileTab?: (request: OpenFileTabRequest) => void;
}) {
  if (files.length === 0) return null;

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={onToggle}
        className="text-muted-foreground hover:text-foreground inline-flex cursor-pointer items-center gap-1 text-xs transition-colors duration-fast"
      >
        <span>{files.length} 个文件</span>
        <ChevronRight
          aria-hidden
          className={cn(
            "size-3.5 shrink-0 transition-transform duration-moderate ease-fluid",
            expanded && "rotate-90",
          )}
        />
      </button>
      {expanded ? (
        <ul className="space-y-1">
          {files.map(file => file.hash === null ? (
            <li key={file.path} className="text-muted-foreground flex items-center gap-2 px-2.5 py-1.5 text-xs">
              <FileText className="size-3.5 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 truncate font-mono">{file.path}</span>
              <span className="shrink-0 text-2xs">已删除</span>
            </li>
          ) : (
            <li key={file.path}>
              <button
                type="button"
                onClick={() => onOpenFileTab?.({ path: file.path, mode: "preview" })}
                className="bg-surface-2/60 hover:bg-surface-2 border-hairline flex w-full cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left transition-colors duration-fast"
              >
                <FileText className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">
                  {file.path}
                </span>
                <span className="text-muted-foreground shrink-0 text-2xs">打开预览</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
