import { formatLocalDateTime } from "@/lib/format/date-time.js";
import type { SceneChanges, Stage } from "../../../../../src/contracts/index.js";
import type { StageState } from "../../../../../src/workflow/index.js";
import { Badge } from "@/components/ui/badge";
import {
  DEMO_REVISION_NOTICE,
  reviewLabels,
  revisionDescription,
} from "../lib/presentation.js";
import { submitRequestChangesAndRevise } from "../lib/review-submit.js";
import { useReviewFlow, type ReviewFlow } from "../hooks/use-review-flow";
import { ReviewDialog } from "./ReviewDialog";

export { submitRequestChangesAndRevise };

type ReviewPanelProps = {
  stage: Stage;
  implemented?: boolean;
  revision?: SceneChanges;
  programAssembled?: boolean;
  state?: StageState;
  version: number | null;
  loaded: boolean;
  busy: boolean;
  demo: boolean;
  runReason: string | null;
  error: string;
  onReview: (operation: "adopt" | "discard" | "request-changes", note?: string) => Promise<boolean>;
  onRevise: () => void;
  flow?: ReviewFlow;
  showActions?: boolean;
};

/** 是否有值得展示的审阅说明（不含与工具条重复的版本号/状态徽标）。 */
export function hasReviewPanelCopy(input: {
  stage: Stage;
  version: number | null;
  revision?: SceneChanges;
  programAssembled?: boolean;
  demo?: boolean;
  reviewNote?: string | null;
  reviewAt?: string | null;
  showActions?: boolean;
}): boolean {
  if (input.version === null) return true;
  if (input.showActions) return true;
  if (revisionDescription(input.revision, input.stage)) return true;
  if (input.programAssembled) return true;
  if (input.demo && input.version > 1) return true;
  if (input.reviewNote?.trim() || input.reviewAt) return true;
  return false;
}

export function ReviewPanel(props: ReviewPanelProps) {
  if (props.flow) return <ReviewPanelView {...props} flow={props.flow} />;
  return <ReviewPanelOwned {...props} />;
}

function ReviewPanelOwned(props: ReviewPanelProps) {
  const flow = useReviewFlow(props);
  return <ReviewPanelView {...props} flow={flow} />;
}

function ReviewPanelView({
  stage, state, revision, version, busy, demo, error, programAssembled = false,
  flow, showActions = false,
}: ReviewPanelProps & { flow: ReviewFlow }) {
  const {
    open, setOpen, review, status, reason, adoptReason, discardReason, handleSubmit,
  } = flow;

  const dialog = version === null ? null : (
    <ReviewDialog stage={stage} open={open} version={version} adoptedVersion={state?.adopted_version}
      busy={busy} error={error} adoptReason={adoptReason} discardReason={discardReason}
      onCancel={() => setOpen(null)} onSubmit={handleSubmit} />
  );

  if (!hasReviewPanelCopy({
    stage,
    version,
    revision,
    programAssembled,
    demo,
    reviewNote: review?.note,
    reviewAt: review?.at,
    showActions,
  })) {
    return dialog;
  }

  if (version === null) {
    return (
      <div className="space-y-1.5 border-t border-border/60 pt-3 text-xs text-muted-foreground" aria-label="版本审阅">
        <p>{reason ?? "尚无版本，请先运行阶段。"}</p>
      </div>
    );
  }

  return (
    <div className="space-y-2 border-t border-border/60 pt-3 text-xs" aria-label="版本审阅">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-medium">
          <span className="text-foreground">v{version}</span>
          <Badge variant={status === "adopted" ? "default" : "secondary"} className="text-xs">
            {reviewLabels[status]}
          </Badge>
        </div>
        {review?.at && (
          <span className="text-muted-foreground text-xs">
            审阅于 <time dateTime={review.at}>{formatLocalDateTime(review.at)}</time>
          </span>
        )}
      </div>

      {revisionDescription(revision, stage) && (
        <p className="text-muted-foreground text-xs">{revisionDescription(revision, stage)}</p>
      )}
      {programAssembled ? (
        <p className="text-muted-foreground bg-muted/40 rounded px-2 py-1 text-xs">由程序拼装，未调用模型</p>
      ) : demo && version > 1 ? (
        <p className="text-muted-foreground bg-muted/40 rounded px-2 py-1 text-xs">{DEMO_REVISION_NOTICE}</p>
      ) : null}
      {review?.note && (
        <div className="rounded-md bg-muted/30 p-2 text-xs">
          <span className="text-muted-foreground block text-xs">审阅意见</span>
          <p className="mt-0.5 text-foreground">{review.note}</p>
        </div>
      )}

      {dialog}
    </div>
  );
}
