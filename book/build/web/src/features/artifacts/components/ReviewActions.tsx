import { Button } from "@/components/ui/button";
import {
  ADOPT_ACTION_HINT,
  DISCARD_ACTION_HINT,
} from "../lib/presentation.js";
import type { ReviewFlow } from "../hooks/use-review-flow";

/** 采用 / 要求修改 / 丢弃；标签头在待审阅与已采用时常显，已采用只留要求修改。 */
export function ReviewActions({
  flow,
  showDiscard = true,
  className,
}: {
  flow: ReviewFlow;
  showDiscard?: boolean;
  className?: string;
}) {
  const { adoptLabel, adoptReason, changesReason, discardReason, requestAdopt, setOpen, status } = flow;
  return (
    <div className={className ?? "flex flex-wrap items-center gap-1.5"}>
      {status !== "adopted" ? (
        <Button
          size="sm"
          disabled={Boolean(adoptReason)}
          title={adoptReason ?? ADOPT_ACTION_HINT}
          onClick={requestAdopt}
          className="h-7.5 text-xs"
        >
          {adoptLabel}
        </Button>
      ) : null}
      <Button
        size="sm"
        variant="outline"
        disabled={Boolean(changesReason)}
        title={changesReason ?? "填写意见，要求一个新版本"}
        onClick={() => setOpen("changes")}
        className="h-7.5 text-xs"
      >
        要求修改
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
