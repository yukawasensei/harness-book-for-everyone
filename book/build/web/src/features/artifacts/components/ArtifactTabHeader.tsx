import { useEffect, useRef, useState } from "react";
import { Maximize2 } from "lucide-react";
import type { Stage } from "../../../../../src/contracts/index.js";
import type { StageState } from "../../../../../src/workflow/index.js";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { StatusIndicator } from "@/components/common/StatusIndicator";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { stageNames } from "../lib/presentation.js";
import type { ReviewFlow } from "../hooks/use-review-flow";
import { ReviewActions } from "./ReviewActions";
import { MoreActionsMenu } from "./MoreActionsMenu";
import { VersionPicker } from "./VersionPicker";

export type ArtifactViewMode = "preview" | "source" | "compare";

const VIEW_LABELS: Record<ArtifactViewMode, string> = {
  preview: "预览",
  source: "源文件",
  compare: "对比",
};

/** 工序标签内容头：面包屑、状态、视图、版本、审阅入口。 */
export function ArtifactTabHeader({
  project, stage, versions, version, state, anchor, view, onViewChange, onVersionChange,
  initialView, viewEpoch, canExpand, onExpand, flow, more,
}: {
  project?: ProjectDetail | null;
  stage: Stage;
  versions: number[];
  version: number | null;
  state?: StageState;
  anchor?: string | null;
  view: ArtifactViewMode;
  onViewChange: (view: ArtifactViewMode) => void;
  /** 外部打开标签时请求的初始视图（预览/源文件/对比） */
  initialView?: ArtifactViewMode | null;
  /** 与 initialView 配对；每次带视图打开时递增 */
  viewEpoch?: number;
  onVersionChange: (version: number | null) => void;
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
  };
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  const currentStatus = version !== null ? (state?.reviews?.[version]?.status ?? "pending") : "pending";
  const crumbs = [stageNames[stage], version !== null ? `v${version}` : null, anchor || null]
    .filter(Boolean)
    .join(" / ");

  useEffect(() => {
    if (viewEpoch == null || !initialView) return;
    onViewChange(initialView);
  }, [viewEpoch, initialView, onViewChange]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => {
      setNarrow((entry?.contentRect.width ?? 0) < 560);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={rootRef} className="border-b border-border/70 bg-card/30 space-y-2 px-3 py-2" aria-label="标签内容头">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <nav className="text-foreground min-w-0 flex-1 truncate text-ui font-medium" title={crumbs} aria-label="面包屑">
          {crumbs || stageNames[stage]}
        </nav>
        {version !== null ? (
          <StatusIndicator value={{ kind: "review", status: currentStatus }} className="shrink-0" />
        ) : state ? (
          <StatusIndicator value={{ kind: "process", status: state.status }} className="shrink-0" />
        ) : null}
        <Tabs value={view} onValueChange={v => onViewChange(v as ArtifactViewMode)} className="gap-0">
          <TabsList className="h-7.5 p-0.5 bg-muted/40">
            {(Object.keys(VIEW_LABELS) as ArtifactViewMode[]).map(key => (
              <TabsTrigger key={key} value={key} className="h-6.5 px-2.5 text-xs">
                {VIEW_LABELS[key]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <VersionPicker
            project={project} stage={stage} versions={versions} version={version}
            state={state} onVersionChange={onVersionChange} compact
          />
          <Button type="button" size="sm" variant="outline" disabled={!canExpand} onClick={onExpand}
            className="h-7.5 gap-1 px-2.5 text-xs" aria-label="放大预览">
            <Maximize2 className="size-3.5" />
            <span className="hidden sm:inline">放大</span>
          </Button>
        </div>

        <div className="flex items-center gap-1.5">
          {!narrow && version !== null ? <ReviewActions flow={flow} showDiscard={false} /> : null}
          <MoreActionsMenu
            busy={more.busy}
            hasVersion={version !== null}
            isStale={more.isStale}
            stage={stage}
            runReason={more.runReason}
            reassembleReason={more.reassembleReason}
            hasRating={more.hasRating}
            onOpenRating={more.onOpenRating}
            onRun={more.onRun}
            onConfirmValid={more.onConfirmValid}
            onReassemble={more.onReassemble}
            onExport={more.onExport}
            review={narrow && version !== null ? {
              adoptLabel: flow.adoptLabel,
              adoptDisabled: Boolean(flow.adoptReason),
              adoptTitle: flow.adoptReason ?? undefined,
              onAdopt: flow.requestAdopt,
              changesDisabled: Boolean(flow.changesReason),
              changesTitle: flow.changesReason ?? undefined,
              onRequestChanges: () => flow.setOpen("changes"),
              discardDisabled: Boolean(flow.discardReason),
              discardTitle: flow.discardReason ?? undefined,
              onDiscard: () => flow.setOpen("discard"),
            } : {
              discardDisabled: Boolean(flow.discardReason),
              discardTitle: flow.discardReason ?? undefined,
              onDiscard: version !== null ? () => flow.setOpen("discard") : undefined,
            }}
          />
        </div>
      </div>
    </div>
  );
}
