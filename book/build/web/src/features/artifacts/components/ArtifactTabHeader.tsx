import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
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
import { MoreActionsMenu } from "./MoreActionsMenu";
import { VersionPicker } from "./VersionPicker";

export type ArtifactViewMode = "preview" | "source" | "compare";
const VIEWS = [
  { key: "preview", label: "预览", icon: Eye },
  { key: "source", label: "源文件", icon: FileCode2 },
  { key: "compare", label: "对比", icon: Columns2 },
] as const;

/** Live controls portal into T4's one-line stage navigation. */
export function ArtifactTabHeader({
  project, stage, versions, version, state, view, onViewChange, onVersionChange,
  initialView, viewEpoch, canCompare, canExpand, onExpand, flow, more,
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

  const meta = <VersionPicker project={project} stage={stage} versions={versions} version={version}
    state={state} onVersionChange={onVersionChange} compact />;
  const actions = <>
    <Tabs value={view} onValueChange={v => onViewChange(v as ArtifactViewMode)} className="gap-0">
      <TabsPrimitive.List aria-label="稿件视图" className="inline-flex h-7 gap-1 rounded-md bg-muted/40">
        {VIEWS.map(({ key, label, icon: Icon }) => (
          <Tooltip key={key}>
            <TooltipTrigger asChild>
              <span className="inline-flex"><TabsTrigger value={key} aria-label={label} disabled={key === "compare" && !canCompare} className="size-7 p-0 transition-none data-[state=active]:bg-background">
                <Icon className="size-4" aria-hidden />
              </TabsTrigger></span>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
        ))}
      </TabsPrimitive.List>
    </Tabs>
    <span className="mx-0.5 h-4 w-px bg-border" aria-hidden />
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" size="icon" variant="ghost" disabled={!canExpand} onClick={onExpand}
          className="size-7 text-muted-foreground" aria-label="放大预览"><Maximize2 className="size-4" aria-hidden /></Button>
      </TooltipTrigger>
      <TooltipContent>放大预览</TooltipContent>
    </Tooltip>
  </>;
  const menu = <MoreActionsMenu {...more} hasVersion={version !== null} stage={stage}
    review={{ discardDisabled: Boolean(flow.discardReason), discardTitle: flow.discardReason ?? undefined,
      onDiscard: version !== null ? () => flow.setOpen("discard") : undefined }} />;
  if (header) return <>
    {header.versionSlot && createPortal(meta, header.versionSlot)}
    {header.actionsSlot && createPortal(actions, header.actionsSlot)}
    {header.moreActionsSlot && createPortal(menu, header.moreActionsSlot)}
  </>;
  return <div className="flex min-w-0 shrink-0 items-center justify-between gap-2 border-b border-border/70 h-11 px-panel">
    {meta}<div className="flex shrink-0 items-center gap-1">{actions}{menu}</div>
  </div>;
}
