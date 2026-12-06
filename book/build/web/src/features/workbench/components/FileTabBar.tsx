import { useEffect, useRef, type Ref } from "react";
import { FolderTree, History, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatTabLabels, type FileTab } from "../lib/file-tabs";

export function FileTabBar({
  tabs,
  activePath,
  dirtyPaths,
  treeOpen,
  treeToggleRef,
  onToggleTree,
  onSelectTab,
  onCloseTab,
  onOpenSnapshots,
  snapshotCount,
}: {
  tabs: readonly FileTab[];
  activePath: string | null;
  dirtyPaths: ReadonlySet<string>;
  treeOpen: boolean;
  treeToggleRef?: Ref<HTMLButtonElement>;
  onToggleTree: () => void;
  onSelectTab: (path: string) => void;
  onCloseTab: (path: string) => void;
  onOpenSnapshots: () => void;
  snapshotCount: number;
}) {
  const labels = formatTabLabels(tabs.map(t => t.path));
  const activeTab = useRef<HTMLDivElement>(null);
  useEffect(() => {
    activeTab.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activePath]);

  return (
    <header className="@container flex h-11 shrink-0 items-center gap-1.5 border-b border-border bg-background px-2 lg:pr-13">
      <Button
        ref={treeToggleRef}
        type="button"
        variant="ghost"
        size="sm"
        aria-label="切换文件树"
        aria-pressed={treeOpen}
        onClick={onToggleTree}
        className={cn(
          "h-7 shrink-0 gap-1.5 px-2 text-xs text-secondary-foreground hover:text-foreground",
          treeOpen && "bg-paper text-foreground shadow-card ring-1 ring-border",
        )}
      >
        <FolderTree className="size-3.5" aria-hidden />
        <span className="hidden sm:inline">文件</span>
      </Button>

      <div
        role="tablist"
        aria-label="已打开文件标签"
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-1"
      >
        {tabs.map(tab => {
          const active = tab.path === activePath;
          const dirty = dirtyPaths.has(tab.path);
          const label = labels.get(tab.path) ?? tab.path;
          return (
            <div
              key={tab.path}
              ref={active ? activeTab : undefined}
              className={cn(
                "group flex h-7 max-w-44 shrink-0 items-center rounded-md border text-ui transition-colors duration-fast",
                active
                  ? "border-border bg-paper text-foreground shadow-card"
                  : "border-transparent bg-transparent text-secondary-foreground hover:bg-accent/70 hover:text-foreground",
              )}
            >
              <button
                type="button"
                role="tab"
                aria-selected={active}
                title={tab.path}
                onClick={() => onSelectTab(tab.path)}
                className="flex min-w-0 flex-1 items-center gap-1.5 px-2 py-1 text-left outline-none"
              >
                <span className="truncate font-mono text-xs">{label}</span>
                {dirty && (
                  <span
                    className="size-1.5 shrink-0 rounded-full bg-warning"
                    aria-label="未保存"
                    title="未保存修改"
                  />
                )}
              </button>
              <button
                type="button"
                aria-label={`关闭 ${tab.path}`}
                onClick={() => onCloseTab(tab.path)}
                className="mr-1 flex size-4 shrink-0 items-center justify-center rounded text-muted-foreground opacity-70 hover:bg-accent hover:text-foreground hover:opacity-100"
              >
                <X className="size-3" />
              </button>
            </div>
          );
        })}
      </div>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        title={snapshotCount > 0 ? `快照 ${snapshotCount}` : "快照"}
        aria-label={snapshotCount > 0 ? `快照 ${snapshotCount}` : "快照"}
        onClick={onOpenSnapshots}
        className="h-7 shrink-0 gap-1 px-2 text-xs whitespace-nowrap text-secondary-foreground hover:text-foreground"
      >
        <History className="size-3.5 shrink-0" aria-hidden />
        <span className="hidden whitespace-nowrap @[34rem]:inline">快照</span>
        {snapshotCount > 0 ? <span className="tabular-nums whitespace-nowrap">{snapshotCount}</span> : null}
      </Button>
    </header>
  );
}
