import { Button } from "@/components/ui/button";
import {
  ADOPT_ACTION_HINT,
  DISCARD_ACTION_HINT,
} from "../lib/presentation.js";
import type { ReviewFlow } from "../hooks/use-review-flow";

/** 决定栏采用动作；兼容独立审阅区的丢弃确认入口。 */
export function ReviewActions({
  flow,
  showDiscard = true,
  className,
}: {
  flow: ReviewFlow;
  showDiscard?: boolean;
  className?: string;
}) {
  const { adoptLabel, adoptReason, discardReason, requestAdopt, setOpen, status } = flow;
  if (flow.current || status !== "pending") return null;
  return (
    <div className={className ?? "flex flex-wrap items-center gap-1.5"}>
      <Button
        size="sm"
        disabled={Boolean(adoptReason)}
        title={adoptReason ?? ADOPT_ACTION_HINT}
        onClick={requestAdopt}
        className="h-7.5 text-xs"
      >
        {adoptLabel}
      </Button>
      {showDiscard ? (
        <Button
          size="sm"
          variant="ghost"
          disabled={Boolean(discardReason)}
          title={discardReason ?? DISCARD_ACTION_HINT}
          onClick={() => setOpen("discard")}
          className="h-7.5 text-xs text-muted-foreground hover:text-destructive"
        >
          丢弃此版本
        </Button>
      ) : null}
    </div>
  );
}
