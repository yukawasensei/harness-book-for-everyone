import { useEffect, useRef, type ReactNode } from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { Columns2, Eye, FileCode2, Maximize2 } from "lucide-react";
import type { Stage } from "../../../../../src/contracts/index.js";
import type { StageState } from "../../../../../src/workflow/index.js";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { Button } from "@/components/ui/button";
import { Tabs, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useWorkbenchHeader } from "../../workbench/hooks/use-workbench-tabs";
import type { ReviewFlow } from "../hooks/use-review-flow";
import { stageNames } from "../lib/presentation.js";
import { MoreActionsMenu } from "./MoreActionsMenu";
import { VersionPicker } from "./VersionPicker";

export type ArtifactViewMode = "preview" | "source" | "compare";
const VIEWS = [
  { key: "preview", label: "预览", icon: Eye },
  { key: "source", label: "源文件", icon: FileCode2 },
  { key: "compare", label: "对比", icon: Columns2 },
] as const;

/** 下层稿件栏：稿名、版本选择、状态标签与带文字的操作。 */
export function ArtifactTabHeader({
  project, stage, versions, version, state, view, onViewChange, onVersionChange,
  initialView, viewEpoch, canCompare, canExpand, onExpand, flow, more, treeAction,
}: {
  project?: ProjectDetail | null;
  stage: Stage;
  versions: number[];
  version: number | null;
  state?: StageState;
  anchor?: string | null;
  view: ArtifactViewMode;
  onViewChange: (view: ArtifactViewMode) => void;
  initialView?: ArtifactViewMode | null;
  viewEpoch?: number;
  onVersionChange: (version: number | null) => void;
  canCompare: boolean;
  canExpand: boolean;
  onExpand: () => void;
  flow: ReviewFlow;
  treeAction?: ReactNode;
  more: {
    busy?: boolean;
    isStale?: boolean;
    runReason: string | null;
    reassembleReason: string | null;
    hasRating?: boolean;
    onOpenRating: () => void;
    onRun: () => void;
    onConfirmValid: () => void;
    onReassemble: () => void;
    onExport: () => void;
    onOpenRunChecks?: () => void;
  };
}) {
  const header = useWorkbenchHeader();
  const applied = useRef<string | null>(null);
  useEffect(() => {
    if (viewEpoch == null || !initialView || (version !== null && !versions.includes(version))) return;
    const request = JSON.stringify([stage, version, viewEpoch, canCompare]);
    if (applied.current === request) return;
    applied.current = request;
    onViewChange(initialView === "compare" && !canCompare ? "preview" : initialView);
  }, [stage, version, versions, viewEpoch, initialView, onViewChange, canCompare]);

  const resolvedTreeAction = treeAction ?? header?.treeAction;

  return (
    <div className="flex min-h-11 min-w-0 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-background px-panel py-1.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="shrink-0 font-serif text-[15px] font-semibold text-foreground">{stageNames[stage]}</span>
        <VersionPicker project={project} stage={stage} versions={versions} version={version}
          state={state} onVersionChange={onVersionChange} compact />
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        <Tabs value={view} onValueChange={v => onViewChange(v as ArtifactViewMode)} className="gap-0">
          <TabsPrimitive.List aria-label="稿件视图" className="inline-flex h-7 items-center gap-0.5 rounded-md bg-muted/50 p-0.5">
            {VIEWS.map(({ key, label, icon: Icon }) => (
              <Tooltip key={key}>
                <TooltipTrigger asChild>
                  <span className="inline-flex">
                    <TabsTrigger
                      value={key}
                      aria-label={label}
                      disabled={key === "compare" && !canCompare}
                      className="h-6 gap-1.5 rounded-sm px-2 text-xs transition-none data-[state=active]:bg-paper data-[state=active]:text-foreground data-[state=active]:shadow-card"
                    >
                      <Icon className="size-3.5" aria-hidden />
                      <span>{label}</span>
                    </TabsTrigger>
                  </span>
                </TooltipTrigger>
                <TooltipContent>{label}</TooltipContent>
              </Tooltip>
            ))}
          </TabsPrimitive.List>
        </Tabs>
        <span className="mx-0.5 h-4 w-px bg-border" aria-hidden />
        {resolvedTreeAction}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button type="button" size="sm" variant="ghost" disabled={!canExpand} onClick={onExpand}
              className="h-7 gap-1.5 px-2 text-xs text-secondary-foreground hover:text-foreground" aria-label="放大预览">
              <Maximize2 className="size-3.5" aria-hidden />
              <span>放大</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>放大预览</TooltipContent>
        </Tooltip>
        <MoreActionsMenu {...more} hasVersion={version !== null} stage={stage}
          review={{ discardDisabled: Boolean(flow.discardReason), discardTitle: flow.discardReason ?? undefined,
            onDiscard: version !== null ? () => flow.setOpen("discard") : undefined }} />
      </div>
    </div>
  );
}
