import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { OverviewIcon, stageIcons } from "../lib/stage-icons";
import { OVERVIEW_TAB_ID, tabTitle, type WorkbenchTab } from "../lib/tabs";

export function WorkbenchTabBar({
  tabs,
  activeId,
  onFocus,
  onClose,
}: {
  tabs: WorkbenchTab[];
  activeId: string;
  onFocus: (tabId: string) => void;
  onClose: (tabId: string) => void;
}) {
  return (
    <div className="border-border/80 bg-muted/20 border-b" aria-label="工作台标签">
      <div
        role="tablist"
        className="flex min-w-0 items-stretch gap-0.5 overflow-x-auto px-1.5 py-1 [scrollbar-width:thin]"
      >
        {tabs.map(tab => {
          const selected = tab.id === activeId;
          const Icon = tab.kind === "overview" ? OverviewIcon : stageIcons[tab.stage];
          const closable = tab.id !== OVERVIEW_TAB_ID;
          return (
            <div
              key={tab.id}
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              className={cn(
                "group flex max-w-[12rem] shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors",
                selected
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
              )}
            >
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                onClick={() => onFocus(tab.id)}
              >
                <Icon className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{tabTitle(tab)}</span>
              </button>
              {closable ? (
                <button
                  type="button"
                  className="text-muted-foreground hover:bg-accent hover:text-foreground rounded-sm p-0.5 opacity-70 group-hover:opacity-100"
                  aria-label={`关闭 ${tabTitle(tab)}`}
                  onClick={event => {
                    event.stopPropagation();
                    onClose(tab.id);
                  }}
                >
                  <X className="size-3" />
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
