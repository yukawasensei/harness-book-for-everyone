import { useCallback, useEffect, useRef, useState } from "react";
import { FileClock } from "lucide-react";
import { Tabs, TabsList, ClosableTabsTrigger } from "@/components/ui/tabs";
import { BriefIcon, OverviewIcon, stageIcons } from "../lib/stage-icons";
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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = useCallback(() => {
    const list = containerRef.current?.querySelector<HTMLElement>('[data-slot="tabs-list"]');
    if (!list) return;
    const { scrollLeft, scrollWidth, clientWidth } = list;
    setCanScrollLeft(scrollLeft > 2);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 2);
  }, []);

  // 激活或新开标签时自动滚入可见区
  useEffect(() => {
    const list = containerRef.current?.querySelector<HTMLElement>('[data-slot="tabs-list"]');
    if (!list) return;
    const activeEl = list.querySelector<HTMLElement>(
      `[data-slot="closable-tabs-trigger"][data-state="active"]`,
    );
    if (activeEl) {
      activeEl.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    checkScroll();
  }, [activeId, tabs, checkScroll]);

  useEffect(() => {
    const list = containerRef.current?.querySelector<HTMLElement>('[data-slot="tabs-list"]');
    if (!list) return;
    checkScroll();
    list.addEventListener("scroll", checkScroll, { passive: true });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(checkScroll) : null;
    ro?.observe(list);
    return () => {
      list.removeEventListener("scroll", checkScroll);
      ro?.disconnect();
    };
  }, [checkScroll]);

  return (
    <div
      ref={containerRef}
      className="relative border-b border-border/70 bg-card/40 flex h-9 min-w-0 items-center overflow-hidden"
      aria-label="工作台标签"
    >
      {/* 左右滚动遮挡边缘提示：token 色，不遮挡关闭按钮与选中底 */}
      {canScrollLeft && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 bottom-0 z-20 w-4 bg-gradient-to-r from-card to-transparent"
        />
      )}
      {canScrollRight && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 bottom-0 z-20 w-4 bg-gradient-to-l from-card to-transparent"
        />
      )}

      <Tabs value={activeId} onValueChange={onFocus} className="gap-0 w-full">
        <TabsList
          aria-label="工作台标签"
          className="bg-transparent text-muted-foreground flex h-9 min-w-0 w-full items-center justify-start gap-1 overflow-x-auto rounded-none px-2 py-0 [scrollbar-width:none]"
        >
          {tabs.map(tab => {
            const Icon = tab.kind === "overview" ? OverviewIcon
              : tab.kind === "brief" ? BriefIcon
              : tab.kind === "run-record" ? FileClock
              : stageIcons[tab.stage];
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
