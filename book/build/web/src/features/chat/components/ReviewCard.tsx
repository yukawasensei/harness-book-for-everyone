import { useEffect, useState } from "react";
import { ChevronRight, FileText, GitCompareArrows } from "lucide-react";
import type { SceneChanges, Stage } from "../../../../../src/contracts/index.js";
import type { ReviewStatus } from "../../../../../src/workflow/index.js";
import { StatusIndicator } from "@/components/common/StatusIndicator";
import {
  canCompareRevision,
  reviewCardSummaryLines,
  SceneChangeSummary,
  stageNames,
  type ArtifactViewMode,
} from "@/features/artifacts";
import { endpoints } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ReviewCard({
  stage, version, decision, note, revision: revisionProp, projectId,
  programAssembled: programAssembledProp,
  onViewArtifact, disabled, className,
}: {
  stage: Stage;
  version: number;
  decision?: Exclude<ReviewStatus, "pending">;
  note?: string;
  /** 版本元数据中的场次变更；未传时按 projectId 拉取 */
  revision?: SceneChanges;
  projectId?: string;
  /** 与右栏同源：provenance.generated_by === "reassemble"；未传时按 projectId 拉取 */
  programAssembled?: boolean;
  onViewArtifact?: (stage: Stage, version: number, view?: ArtifactViewMode) => void;
  onAdopt?: (stage: Stage, version: number) => Promise<void> | void;
  onDiscard?: (stage: Stage, version: number) => Promise<void> | void;
  onRequestChanges?: (stage: Stage, version: number, note: string) => Promise<void> | void;
  disabled?: boolean;
  className?: string;
}) {
  const stageLabel = stageNames[stage] ?? stage;
  const [revision, setRevision] = useState<SceneChanges | undefined>(revisionProp);
  const [programAssembled, setProgramAssembled] = useState(!!programAssembledProp);

  useEffect(() => {
    setRevision(revisionProp);
  }, [revisionProp]);

  useEffect(() => {
    setProgramAssembled(!!programAssembledProp);
  }, [programAssembledProp]);

  useEffect(() => {
    if (revisionProp !== undefined || !projectId) return;
    const controller = new AbortController();
    void endpoints.projects.get(projectId, controller.signal)
      .then(project => {
        if (controller.signal.aborted) return;
        setRevision(project.version_metadata?.[stage]?.[version]?.revision);
        setProgramAssembled(project.provenance?.[stage]?.[version]?.generated_by === "reassemble");
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setRevision(undefined);
          setProgramAssembled(false);
        }
      });
    return () => controller.abort();
  }, [revisionProp, projectId, stage, version]);

  const lines = reviewCardSummaryLines(stage, revision, { version, programAssembled });
  const isFirstEdition = lines.length === 1 && lines[0] === "首版";
  const showCompare = canCompareRevision(revision) && Boolean(onViewArtifact);

  return (
    <Card className={cn("border-border bg-card max-w-2xl w-full shadow-xs", className)}>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <FileText className="size-4 shrink-0 text-foreground" />
            <span className="text-sm font-semibold text-foreground truncate">
              {stageLabel} v{version} · 已交稿
            </span>
            {isFirstEdition && (
              <span className="text-muted-foreground text-xs font-normal">首版</span>
            )}
          </div>
          {decision ? (
            <StatusIndicator value={{ kind: "review", status: decision }} />
          ) : null}
        </div>

        {!isFirstEdition && <SceneChangeSummary lines={lines} />}

        {note && decision === "changes_requested" && (
          <p className="text-muted-foreground bg-muted/40 rounded-md p-2.5 text-xs whitespace-pre-wrap leading-relaxed">{note}</p>
        )}

        {onViewArtifact && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {showCompare ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled}
                onClick={() => onViewArtifact(stage, version, "compare")}
                className="h-8 gap-1.5 text-xs font-medium"
              >
                <GitCompareArrows className="size-3.5" />
                查看变更
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant={decision ? "secondary" : "default"}
              disabled={disabled}
              onClick={() => onViewArtifact(stage, version, "preview")}
              className="h-8 gap-1.5 text-xs font-medium"
            >
              {decision === "adopted" ? "查看" : "查看并审阅"}
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
