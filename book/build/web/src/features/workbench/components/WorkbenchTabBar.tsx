import { useEffect, useRef, type ReactNode, type Ref } from "react";
import { Check } from "lucide-react";
import type { ProjectDetail } from "@server/protocol";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { defaultTabsState, type WorkbenchStage, type WorkbenchTab } from "../lib/tabs";

const labels: Record<WorkbenchStage, string> = { brief: "简报", story: "故事", script: "剧本", bible: "设定", board: "分镜" };
export type WorkbenchStageStatus = "unstarted" | "pending" | "adopted" | "stale" | "running" | "changes_requested" | "discarded";
const statusLabels: Record<WorkbenchStageStatus, string> = {
  unstarted: "未开始", pending: "待审阅", adopted: "已采用", stale: "待更新", running: "运行中",
  changes_requested: "待修改", discarded: "已丢弃",
};
export function stageNavigationStatus(project: ProjectDetail | null | undefined, stage: WorkbenchStage): WorkbenchStageStatus {
  if (stage === "brief") return project?.brief?.current_version != null ? "adopted" : "unstarted";
  const state = project?.stages[stage];
  if (project?.running?.stage === stage) return "running";
  if (state?.status === "stale") return "stale";
  if (!state?.versions.length) return "unstarted";
  if (state.versions.some(version => (state.reviews?.[version]?.status ??
    (state.adopted_version === version ? "adopted" : "pending")) === "pending")) return "pending";
  if (state.adopted_version != null) return "adopted";
  return state.reviews?.[state.versions.at(-1)!]?.status ?? "pending";
}
export type WorkbenchTabBarProps = {
  tabs?: WorkbenchTab[];
  activeId: string;
  project?: ProjectDetail | null;
  onFocus: (id: string) => void;
  /** Legacy preview compatibility; stages are never closable. */
  onClose?: (id: string) => void;
  activeMeta?: ReactNode;
  actions?: ReactNode;
  treeAction?: ReactNode;
  moreActions?: ReactNode;
  versionSlotRef?: Ref<HTMLDivElement>;
  actionsSlotRef?: Ref<HTMLDivElement>;
  moreActionsSlotRef?: Ref<HTMLDivElement>;
};

/** One line: fixed stage navigation, current version/status, actions | tree | more. */
export function WorkbenchTabBar({
  activeId, project, onFocus, activeMeta, actions, treeAction, moreActions,
  versionSlotRef, actionsSlotRef, moreActionsSlotRef,
}: WorkbenchTabBarProps) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current?.querySelector<HTMLElement>('[role="tab"][data-state="active"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeId]);
  return (
    <div ref={root} className="flex h-11 min-w-0 shrink-0 items-center gap-2 border-b border-border/70 bg-card/30 px-2" aria-label="工作台阶段导航">
      <Tabs value={activeId} onValueChange={onFocus} className="min-w-0 flex-1 gap-0">
        <TabsList aria-label="阶段工序" className="h-9 w-full justify-start gap-1 overflow-x-auto rounded-none bg-transparent p-0 [scrollbar-width:none]">
          {defaultTabsState().tabs.map(tab => {
            const stage: WorkbenchStage = tab.kind === "artifact" ? tab.stage : "brief";
            const status = stageNavigationStatus(project, stage);
            return (
              <div key={tab.id} className="relative flex shrink-0 items-center gap-1">
                <TabsTrigger value={tab.id} data-stage={stage} data-status={status}
                  aria-label={`${labels[stage]} · ${statusLabels[status]}`}
                  className={cn("h-7.5 gap-1.5 px-2 text-xs", status === "unstarted" && "text-muted-foreground")}>
                  {status === "adopted" ? <Check className="size-3 text-success-text" aria-hidden /> : (
                    <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full",
                      status === "stale" ? "bg-warning" : status === "pending" ? "bg-primary"
                        : status === "running" ? "bg-primary animate-pulse" : "bg-muted-foreground/30")} />
                  )}
                  <span>{labels[stage]}</span>
                </TabsTrigger>
                {tab.id === activeId && <div ref={versionSlotRef} data-workbench-slot="version" className="relative z-10 flex shrink-0 items-center gap-1 text-xs">{activeMeta}</div>}
              </div>
            );
          })}
        </TabsList>
      </Tabs>
      <div className="flex shrink-0 items-center gap-1" aria-label="工作台工具">
        <div ref={actionsSlotRef} data-workbench-slot="actions" className="flex items-center gap-1 empty:hidden">{actions}</div>
        {treeAction}
        <div ref={moreActionsSlotRef} data-workbench-slot="more" className="flex items-center gap-1 empty:hidden">{moreActions}</div>
      </div>
    </div>
  );
}
