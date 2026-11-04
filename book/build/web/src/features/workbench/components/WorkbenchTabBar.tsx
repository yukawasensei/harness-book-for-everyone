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
    <div className="border-border/80 bg-muted/20 border-b" aria-label="工作台标签">
      <Tabs value={activeId} onValueChange={onFocus} className="gap-0">
        <TabsList
          aria-label="工作台标签"
          className="bg-transparent text-muted-foreground flex h-auto min-w-0 w-full items-stretch justify-start gap-0.5 overflow-x-auto rounded-none px-1.5 py-1 [scrollbar-width:thin]"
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
