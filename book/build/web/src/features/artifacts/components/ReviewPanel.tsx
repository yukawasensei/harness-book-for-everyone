import { formatLocalDateTime } from "@/lib/format/date-time.js";
import type { SceneChanges, Stage } from "../../../../../src/contracts/index.js";
import type { StageState } from "../../../../../src/workflow/index.js";
import { Badge } from "@/components/ui/badge";
import {
  ADOPT_ACTION_HINT,
  DEMO_REVISION_NOTICE,
  reviewLabels,
  revisionDescription,
} from "../lib/presentation.js";
import { submitRequestChangesAndRevise } from "../lib/review-submit.js";
import { useReviewFlow, type ReviewFlow } from "../hooks/use-review-flow";
import { ReviewDialog } from "./ReviewDialog";
import { ReviewActions } from "./ReviewActions";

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
  flow, showActions = true,
}: ReviewPanelProps & { flow: ReviewFlow }) {
  const {
    open, setOpen, note, setNote, exampleNote, editedDemoNotice,
    review, status, current, reason, adoptReason, discardReason, changesReason, handleSubmit,
  } = flow;

  if (version === null) {
    return (
      <div className="space-y-2 rounded-lg border border-border/80 bg-card p-3 text-xs" aria-label="版本审阅">
        <p className="text-muted-foreground">{reason ?? "尚无版本，请先运行阶段。"}</p>
      </div>
    );
  }

  return (
    <div className="space-y-2 rounded-lg border border-border/80 bg-card p-3 text-xs" aria-label="版本审阅">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-medium">
          <span>v{version}</span>
          <Badge variant={status === "adopted" ? "default" : "secondary"} className="text-2xs">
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

      {showActions ? <ReviewActions flow={flow} className="flex flex-wrap gap-2 pt-1" /> : null}
      {showActions ? <p className="text-muted-foreground text-xs">{ADOPT_ACTION_HINT}</p> : null}
      {showActions && (changesReason || adoptReason) && (
        <p className="text-muted-foreground text-xs">
          {changesReason}{adoptReason && adoptReason !== changesReason ? ` · ${adoptReason}` : ""}
        </p>
      )}

      <ReviewDialog
        stage={stage}
        open={open} version={version} adoptedVersion={state?.adopted_version}
        note={note} onNoteChange={setNote} busy={busy} error={error} demo={demo}
        exampleNote={exampleNote} editedDemoNotice={editedDemoNotice}
        showDownstreamHint={current}
        adoptReason={adoptReason} reason={changesReason} discardReason={discardReason}
        onCancel={() => setOpen(null)} onSubmit={handleSubmit}
      />
    </div>
  );
}
