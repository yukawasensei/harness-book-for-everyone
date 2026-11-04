import { FileClock } from "lucide-react";
import { Tabs, TabsList, ClosableTabsTrigger } from "@/components/ui/tabs";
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
    <div className="border-b border-border/70 bg-card/40 flex h-9 min-w-0 items-center overflow-hidden" aria-label="工作台标签">
      <Tabs value={activeId} onValueChange={onFocus} className="gap-0 w-full">
        <TabsList
          aria-label="工作台标签"
          className="bg-transparent text-muted-foreground flex h-9 min-w-0 w-full items-center justify-start gap-1 overflow-x-auto rounded-none px-2 py-0 [scrollbar-width:thin]"
        >
          {tabs.map(tab => {
            const Icon = tab.kind === "overview" ? OverviewIcon : tab.kind === "run-record" ? FileClock : stageIcons[tab.stage];
            const closable = tab.id !== OVERVIEW_TAB_ID;
            const title = tabTitle(tab);
            return (
              <ClosableTabsTrigger
                key={tab.id}
                value={tab.id}
                closable={closable}
                closeLabel={`关闭 ${title}`}
                onClose={() => onClose(tab.id)}
              >
                <Icon className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{title}</span>
              </ClosableTabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>
    </div>
  );
}
