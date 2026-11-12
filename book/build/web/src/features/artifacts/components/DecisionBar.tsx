import type { SceneChanges } from "../../../../../src/contracts/index.js";
import type { ReviewFlow } from "../hooks/use-review-flow";
import { ReviewActions } from "./ReviewActions";

/** Stays outside the document's scrolling region. */
export function DecisionBar({ flow, running }: { flow: ReviewFlow; running: boolean }) {
  if (running || flow.current || flow.status !== "pending") return null;
  return (
    <div className="flex shrink-0 items-center justify-end border-t border-border/80 bg-background px-4 py-3" aria-label="稿件决定">
      <ReviewActions flow={flow} showDiscard={false} />
    </div>
  );
}

export function revisionMetaText(revision?: SceneChanges): string | null {
  if (revision?.revise_from == null) return null;
  return `基于 v${revision.revise_from} 修改${revision.resubmitted.length ? ` · 重交 ${revision.resubmitted.join("、")}` : ""}`;
}
