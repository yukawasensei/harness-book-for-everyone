import { useCallback, useMemo, useState } from "react";
import type { Stage } from "../../../../../src/contracts/index.js";
import type { ProjectDetail, ServerConfig } from "../../../../../src/server/protocol.js";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { resolveDiffBaseVersion } from "@/lib/json-diff";
import { ArtifactPreview } from "./ArtifactPreview";
import { ArtifactTabHeader, type ArtifactViewMode } from "./ArtifactTabHeader";
import { CompareView } from "./CompareView";
import { SourceView } from "./SourceView";
import { useScrollToAnchor } from "../hooks/use-scroll-to-anchor";
import { useReviewFlow } from "../hooks/use-review-flow";
import { ReviewDialog } from "./ReviewDialog";
import { DecisionBar } from "./DecisionBar";
import { RatingDialog } from "./RatingDialog";
import { ArtifactStaleNotice } from "./ArtifactStaleNotice";
import { BibleImpactNotice, ReworkDialog, type ReworkOperation } from "./ReworkPanel";
import { ExpandedPreview } from "./ExpandedPreview";
import { useArtifactPreview } from "../hooks/use-artifact-preview";
import { artifactGuidance, readerMessage, stageNames, type LiveRow } from "../lib/presentation.js";
import { downloadBoard } from "../lib/download-board";
import { boardBasedOnLatest } from "./board/BoardStaleBanner";

export function ArtifactPanel({
  id, project, config, stage, version, onVersionChange,
  runningBusy, submitting, error, demo, onAction, onExecuteRun, anchor = null,
  initialView = null, viewEpoch, onViewChange, onOpenRunChecks,
}: {
  id: string;
  project: ProjectDetail | null;
  config: ServerConfig;
  stage: Stage;
  version: number | null;
  onVersionChange: (version: number | null) => void;
  rows: LiveRow[];
  runningBusy: boolean;
  submitting: boolean;
  error: string;
  demo: boolean;
  onAction: (operation: () => Promise<void>) => Promise<boolean>;
  onExecuteRun: (reviseFrom?: number, staging?: "resume" | "restart", confirmed?: boolean) => Promise<boolean>;
  anchor?: string | null;
  initialView?: ArtifactViewMode | null;
  viewEpoch?: number;
  onViewChange?: (view: ArtifactViewMode) => void;
  onOpenRunChecks?: () => void;
}) {
  const preview = useArtifactPreview(id, project, stage, version);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [view, setView] = useState<ArtifactViewMode>("preview");
  const changeView = useCallback((next: ArtifactViewMode) => {
    setView(next);
    onViewChange?.(next);
  }, [onViewChange]);
  const state = project?.stages[stage];
  const implemented = config.runnable_stages.includes(stage);
  const rawReason = project?.run_blocked_reasons[stage];
  const blockedReason = !implemented ? `${stageNames[stage]}暂未开放运行。` : rawReason ? readerMessage(rawReason) : null;
  const guidance = artifactGuidance(stage, implemented, state?.adopted_version);
  const revision = version === null ? undefined : project?.version_metadata?.[stage]?.[version]?.revision;
  const busy = runningBusy || submitting;
  const loaded = Boolean(preview.visiblePreview && !preview.previewError);

  const reviewFlow = useReviewFlow({
    stage, state, version, loaded, busy, implemented, runReason: blockedReason, demo,
    onReview: (op, note) => onAction(async () => {
      await api(`${preview.path}/stages/${stage}/${op}`, {
        version, confirmed: op === "adopt" && state?.adopted_version != null,
        ...(note === undefined ? {} : { note }),
      });
    }),
  });
  function openConfirm(operation: ReworkOperation, reviseFrom?: number) {
    preview.setConfirm({ operation, reviseFrom });
  }
  function requestRun(reviseFrom?: number) {
    if (project?.stages[stage].adopted_version != null || project?.staging?.[stage]) {
      openConfirm(reviseFrom === undefined ? "run" : "revise", reviseFrom);
      return;
    }
    void onExecuteRun(reviseFrom, undefined, false);
  }

  const isStale = state?.status === "stale";
  const basedOnLatest = stage === "board" && boardBasedOnLatest(project, version);
  const reassembleReason = stage === "board" ? readerMessage(project?.reassemble_reason ?? "") || null : "仅分镜提示词支持重新拼装。";
  const currentRating = version !== null && project ? project.ratings?.[stage]?.[version] : undefined;
  const baseVersion = useMemo(() => {
    if (version === null) return null;
    const source = project?.provenance?.[stage]?.[version];
    return resolveDiffBaseVersion(version, preview.versions, {
      revise_from: revision?.revise_from ?? undefined,
      reassembled_from: source?.reassembled_from ?? undefined,
    });
  }, [version, preview.versions, project, stage, revision]);

  const canCompare = baseVersion !== null;
  const visibleView = view === "compare" && !canCompare ? "preview" : view;
  useScrollToAnchor(anchor, loaded && visibleView === "preview");
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden" aria-label={`${stageNames[stage]}产物`}>
      <ArtifactTabHeader
        project={project} stage={stage} versions={preview.versions} version={version} state={state}
        anchor={anchor} view={visibleView} onViewChange={changeView} initialView={initialView} viewEpoch={viewEpoch}
        onVersionChange={onVersionChange}
        canCompare={canCompare}
        canExpand={Boolean(preview.visiblePreview) && visibleView === "preview"}
        onExpand={() => preview.setExpanded(true)}
        flow={reviewFlow}
        more={{
          onOpenRunChecks, busy, isStale, runReason: blockedReason, reassembleReason, hasRating: Boolean(currentRating),
          onOpenRating: () => setRatingOpen(true), onRun: () => requestRun(),
          onConfirmValid: () => openConfirm("confirm-valid"), onReassemble: () => openConfirm("reassemble"),
          onExport: () => { if (version !== null) void onAction(() => downloadBoard(id, version)); },
        }}
      />

      <div className="min-h-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto bg-desk px-4 py-6 sm:px-7 sm:py-7">
        <div className="mx-auto w-full max-w-[760px] space-y-3 empty:hidden">
          {error && <p className="text-destructive text-xs" role="alert">{error}</p>}
          {isStale && basedOnLatest
            ? <Alert variant="info">已带入最新设定集外观，审阅后采用即可。</Alert>
            : <ArtifactStaleNotice isStale={isStale} />}
          {!implemented && <Alert variant="warning">{stageNames[stage]}暂未开放运行。</Alert>}
          {project?.staging?.[stage] && (
            <Alert variant="warning">
              暂存：{project.staging[stage]!.count} 场
            </Alert>
          )}
          {project && <BibleImpactNotice key={`bible-impact:${stage}:${version}`} project={project} stage={stage} version={version} />}
        </div>

        <div className="mx-auto w-full max-w-[760px] min-w-0 overflow-x-hidden space-y-3" aria-label="产物内容">
          {preview.previewError ? (
            <p className="text-destructive text-xs" role="alert">{preview.previewError}</p>
          ) : !preview.visiblePreview ? (
            version === null ? (
              <div className="flex flex-col items-start gap-3">
                <p className="text-muted-foreground text-xs">{guidance.empty}</p>
                {implemented && (
                  <Button type="button" size="sm" variant="outline" className="h-8 text-ui"
                    disabled={Boolean(busy || blockedReason)} title={blockedReason ?? undefined}
                    onClick={() => requestRun()}>
                    继续
                  </Button>
                )}
              </div>
            ) : <p className="text-muted-foreground text-xs">正在读取版本…</p>
          ) : visibleView === "source" ? (
            <div className="rounded-sm bg-paper p-5 shadow-paper sm:p-8">
              <SourceView value={preview.visiblePreview.value} />
            </div>
          ) : visibleView === "compare" && version !== null ? (
            <div className="rounded-sm bg-paper p-5 shadow-paper sm:p-8">
              <CompareView
                path={preview.path} stage={stage} version={version}
                baseVersion={baseVersion} currentValue={preview.visiblePreview.value}
              />
            </div>
          ) : (
            <div className="rounded-sm bg-paper px-6 py-8 shadow-paper sm:px-12 sm:py-11">
              <ArtifactPreview
                stage={stage} value={preview.visiblePreview.value} bible={preview.bible} script={preview.script}
                onCompare={canCompare ? () => changeView("compare") : undefined}
                revision={revision} projectId={id} version={version}
                onExport={version !== null ? () => { void onAction(() => downloadBoard(id, version)); } : undefined}
              />
            </div>
          )}
        </div>
      </div>
      {version !== null && <DecisionBar flow={reviewFlow} running={runningBusy} />}
      {version !== null && <ReviewDialog
        stage={stage} open={reviewFlow.open} version={version} adoptedVersion={state?.adopted_version}
        busy={busy || reviewFlow.submitting} error={error} adoptReason={reviewFlow.adoptReason} discardReason={reviewFlow.discardReason}
        onCancel={() => reviewFlow.setOpen(null)} onSubmit={reviewFlow.handleSubmit}
      />}
      {preview.confirm && (
        <ReworkDialog
          key={`${stage}:${preview.confirm.operation}`} operation={preview.confirm.operation}
          staging={(preview.confirm.operation === "run" || preview.confirm.operation === "revise") && Boolean(project?.staging?.[stage])}
          busy={submitting} error={error} onCancel={() => preview.setConfirm(null)}
          onConfirm={async (reason, choice) => {
            const op = preview.confirm!.operation;
            const ok = op === "run" || op === "revise"
              ? await onExecuteRun(preview.confirm!.reviseFrom, choice, true)
              : await onAction(async () => { await api(`${preview.path}/stages/${stage}/${op}`, { confirmed: true, reason }); });
            if (ok) preview.setConfirm(null);
            return ok;
          }}
        />
      )}
      {version !== null && <RatingDialog key={`rating:${id}:${stage}:${version}`} open={ratingOpen} onOpenChange={setRatingOpen}
        path={preview.path} stage={stage} version={version} rating={currentRating} busy={busy}
        onSave={(scores, note) => onAction(async () => { await api(`${preview.path}/stages/${stage}/rating`, { version, scores, note }); })} />}
      {preview.expanded && preview.visiblePreview && <ExpandedPreview dialogRef={preview.previewDialog} stage={stage} version={version}
        projectId={id} value={preview.visiblePreview.value} bible={preview.bible} script={preview.script}
        revision={revision} onClose={() => preview.setExpanded(false)} />}
    </div>
  );
}
