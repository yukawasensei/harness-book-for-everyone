import type React from "react";
import { ChevronRight, FileCheck2, FileText } from "lucide-react";
import type { SceneChanges, Stage } from "../../../../../src/contracts/index.js";
import type { ReviewStatus } from "../../../../../src/workflow/index.js";
import { Badge } from "@/components/ui/badge";
import { stageNames, type ArtifactViewMode } from "@/features/artifacts";
import { cn } from "@/lib/utils";

export function ReviewCard({
  stage,
  version,
  decision,
  isReplaced = false,
  onViewArtifact,
  disabled,
  className,
}: {
  stage: Stage;
  version: number;
  decision?: Exclude<ReviewStatus, "pending">;
  note?: string;
  revision?: SceneChanges;
  projectId?: string;
  programAssembled?: boolean;
  /** 是否已被同阶段新版本取代 */
  isReplaced?: boolean;
  onViewArtifact?: (stage: Stage, version: number, view?: ArtifactViewMode) => void;
  onAdopt?: (stage: Stage, version: number) => Promise<void> | void;
  onDiscard?: (stage: Stage, version: number) => Promise<void> | void;
  onRequestChanges?: (stage: Stage, version: number, note: string) => Promise<void> | void;
  disabled?: boolean;
  className?: string;
}) {
  const stageLabel = stageNames[stage] ?? stage;
  const isAdopted = decision === "adopted";

  function handleOpen() {
    if (disabled) return;
    onViewArtifact?.(stage, version, "preview");
  }

  if (isReplaced) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={handleOpen}
        className={cn(
          "group flex w-full max-w-2xl min-h-delivery-row items-center justify-between rounded-lg border border-border/40 bg-muted/20 px-3.5 py-2 text-left text-ui text-muted-foreground/60 transition-colors select-none cursor-pointer hover:bg-muted/30 hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 disabled:cursor-not-allowed",
          className,
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="size-4 opacity-50 shrink-0" />
          <span className="truncate">{stageLabel} v{version}</span>
          <Badge variant="outline" className="text-xs text-muted-foreground/70 shrink-0">已被取代</Badge>
        </div>
        <span className="inline-flex items-center gap-1 text-ui text-muted-foreground/70 group-hover:text-foreground group-hover:underline shrink-0 ml-2">
          打开
          <ChevronRight className="size-3" />
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={handleOpen}
      className={cn(
        "group flex w-full max-w-2xl min-h-delivery-row items-center justify-between rounded-lg border px-3.5 py-2 text-left text-ui transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 disabled:cursor-not-allowed",
        isAdopted
          ? "border-adopted-border/60 bg-paper text-foreground hover:bg-accent/40"
          : "border-border bg-card text-card-foreground hover:bg-accent/40",
        className,
      )}
    >
      <div className="flex items-center gap-2 min-w-0">
        {isAdopted ? (
          <FileCheck2 className="size-4 text-adopted-text shrink-0" />
        ) : (
          <FileText className="size-4 text-primary shrink-0" />
        )}
        <span className="font-medium truncate">{stageLabel} v{version}</span>
        <Badge variant={isAdopted ? "adopted" : "pending"} className="text-xs shrink-0">
          {isAdopted ? "已采用" : "待你审阅"}
        </Badge>
      </div>
      <span className="inline-flex items-center gap-1 text-ui font-medium text-primary group-hover:underline shrink-0 ml-2">
        {isAdopted ? "查看" : "打开"}
        <ChevronRight className="size-3" />
      </span>
    </button>
  );
}
