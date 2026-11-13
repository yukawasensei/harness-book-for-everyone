import type { Stage } from "../../../../../../src/contracts/index.js";
import type { ProjectDetail } from "../../../../../../src/server/protocol.js";
import { Badge } from "@/components/ui/badge";
import { formatLocalDateTime } from "@/lib/format/date-time.js";
import { reviewLabels, revisionDescription } from "../../lib/presentation.js";

export function VersionReviewSummary({
  stage,
  version,
  project,
}: {
  stage: Stage;
  version: number | null;
  project?: ProjectDetail | null;
}) {
  if (version === null) {
    return <p className="text-xs text-muted-foreground">尚无版本，请先运行工序。</p>;
  }

  const state = project?.stages[stage];
  const review = state?.reviews?.[version];
  const status = review?.status ?? (state?.adopted_version === version ? "adopted" : "pending");
  const revision = project?.version_metadata?.[stage]?.[version]?.revision;
  const programAssembled = project?.provenance?.[stage]?.[version]?.generated_by === "reassemble";
  const desc = revisionDescription(revision, stage);

  return (
    <div className="space-y-2 text-xs" aria-label="本版审阅摘要">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-ui font-medium">
          <span className="text-foreground">v{version}</span>
          <Badge
            variant={status === "adopted" ? "default" : status === "changes_requested" ? "warning" : "secondary"}
            className="text-xs"
          >
            {reviewLabels[status] ?? status}
          </Badge>
        </div>
        {review?.at && (
          <span className="text-muted-foreground text-2xs">
            审阅于 <time dateTime={review.at}>{formatLocalDateTime(review.at)}</time>
          </span>
        )}
      </div>

      {desc && (
        <p className="text-muted-foreground text-xs">{desc}</p>
      )}

      {programAssembled && (
        <p className="text-muted-foreground bg-muted/40 rounded px-2 py-1 text-xs">
          由程序拼装，未调用模型
        </p>
      )}

      {review?.note && (
        <div className="rounded-md bg-muted/30 p-2 text-xs">
          <span className="text-muted-foreground block text-xs">审阅意见</span>
          <p className="mt-0.5 text-sm text-foreground whitespace-pre-wrap break-words">{review.note}</p>
        </div>
      )}
    </div>
  );
}
