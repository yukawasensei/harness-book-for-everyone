import { useEffect, useId, useRef, useState, type ReactNode, type Ref } from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { moderate } from "@/lib/motion";
import { useMotionPresets } from "@/hooks/use-motion-presets";
import { AgentOrb } from "@/components/common/AgentOrb";
import { StatusIndicator, type StatusIndicatorValue } from "@/components/common/StatusIndicator";
import { Check } from "lucide-react";
import type { ProjectDetail } from "@server/protocol";
import { Tabs, TabsTrigger } from "@/components/ui/tabs";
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
  const selectionId = useId();
  const reducedMotion = useReducedMotion() !== false;
  const { fadeIn } = useMotionPresets();
  const [pointerSelection, setPointerSelection] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current?.querySelector<HTMLElement>('[role="tab"][data-state="active"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeId]);
  const statuses = defaultTabsState().tabs.map(tab => {
    const stage: WorkbenchStage = tab.kind === "artifact" ? tab.stage : "brief";
    return { tab, stage, status: stageNavigationStatus(project, stage) };
  });
  const adoptedCount = statuses.filter(item => item.status === "adopted").length;

  return (
    <div ref={root} className="@container flex h-11 min-w-0 shrink-0 items-center justify-between gap-1.5 border-b border-border/70 bg-background px-panel lg:pr-13 @[560px]:gap-2" aria-label="工作台阶段导航">
      <LayoutGroup id={selectionId}><Tabs value={activeId} onValueChange={onFocus} className="min-w-0 flex-1 gap-0">
        <TabsPrimitive.List aria-label="阶段工序" className="relative inline-flex h-9 w-full min-w-0 items-center justify-start gap-0 overflow-x-auto [scrollbar-width:none] @[560px]:gap-0.5"
          onPointerDownCapture={() => setPointerSelection(true)} onKeyDownCapture={() => setPointerSelection(false)}>
          {statuses.map(({ tab, stage, status }, index) => {
            const indicator: StatusIndicatorValue = status === "pending" || status === "changes_requested" || status === "discarded"
              ? { kind: "review", status }
              : { kind: "process", status: status === "unstarted" ? "locked" : status };
            const next = statuses[index + 1];
            const isActive = tab.id === activeId;
            return (
              <div key={tab.id} className="relative flex shrink-0 items-center">
                <TabsTrigger value={tab.id} data-stage={stage} data-status={status}
                  aria-label={`${labels[stage]} · ${statusLabels[status]}`}
                  className={cn(
                    "relative min-h-list-row gap-1 px-1.5 text-ui transition-none @[560px]:gap-1.5 @[560px]:px-2",
                    status === "unstarted" && !isActive && "text-muted-foreground",
                    status === "adopted" && !isActive && "text-secondary-foreground",
                    status === "running" && "text-running-text",
                    isActive && "font-semibold text-primary",
                  )}>
                  {isActive && <motion.span aria-hidden className="pointer-events-none absolute inset-0 rounded-md bg-paper shadow-card ring-1 ring-primary/25"
                    {...fadeIn} initial={pointerSelection && reducedMotion ? fadeIn.initial : false}
                    layout={pointerSelection && !reducedMotion}
                    layoutId={pointerSelection && !reducedMotion ? "stage-selection" : undefined}
                    transition={moderate} />}
                  <span className="relative inline-flex items-center gap-1 @[560px]:gap-1.5">
                    {status === "adopted" ? (
                      <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-full border border-adopted-border bg-adopted-subtle text-adopted-text" aria-hidden>
                        <Check className="size-3" strokeWidth={2.5} />
                      </span>
                    ) : status === "running" ? (
                      <AgentOrb size={12} role="presentation" aria-label="正在写" />
                    ) : (
                      <span aria-hidden><StatusIndicator value={indicator} showLabel={false} /></span>
                    )}
                    <span>{labels[stage]}</span>
                  </span>
                </TabsTrigger>
                {isActive && (
                  <div ref={versionSlotRef} data-workbench-slot="version" className="relative z-10 ml-1 flex shrink-0 items-center gap-1 text-xs empty:hidden">{activeMeta}</div>
                )}
                {next ? (
                  <span
                    aria-hidden="true"
                    data-stage-connector=""
                    className={cn(
                      "mx-0.5 h-[1.5px] w-1.5 min-w-0.5 shrink-0 rounded-full @[560px]:w-2.5",
                      status === "adopted" && next.status === "adopted"
                        ? "bg-adopted-text/60"
                        : status === "adopted" && (next.status === "running" || next.tab.id === activeId)
                          ? "bg-gradient-to-r from-adopted-text/60 to-primary"
                          : "bg-border",
                    )}
                  />
                ) : null}
              </div>
            );
          })}
        </TabsPrimitive.List>
      </Tabs></LayoutGroup>
      <div className="flex shrink-0 items-center gap-2" aria-label="工作台工具">
        <span className="shrink-0 whitespace-nowrap font-mono text-2xs text-muted-foreground">
          {adoptedCount} / 5 阶段已采用
        </span>
        <div ref={actionsSlotRef} data-workbench-slot="actions" className="flex items-center gap-1 empty:hidden">{actions}</div>
        {treeAction}
        <div ref={moreActionsSlotRef} data-workbench-slot="more" className="flex items-center gap-1 empty:hidden">{moreActions}</div>
      </div>
    </div>
  );
}
