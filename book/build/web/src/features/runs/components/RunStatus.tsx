import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { stopReason } from "../lib/stop-reason";

/** 与 StatusIndicator 一致的语义色小点；错误独立于最终是否交稿。
 * compact：树行使用完整短词；相对时间由树行按剩余空间省略。 */
export function RunStatus({
  reason,
  hasErrors = false,
  compact = false,
}: {
  reason: string | null;
  hasErrors?: boolean;
  compact?: boolean;
}) {
  const status = stopReason(reason);
  const variant = status.tone === "muted" ? "secondary" : status.tone;
  const label = compact ? status.shortLabel : status.label;
  return (
    <span
      title={status.label}
      className="inline-flex shrink-0 items-center gap-1"
    >
      {hasErrors && <span title="记录含错误" className="inline-flex shrink-0 items-center">
        <span className="size-1.5 rounded-full bg-destructive" aria-hidden />
        <span className="sr-only">记录含错误</span>
      </span>}
      <Badge
        variant={variant}
        className={cn("text-2xs px-1.5 py-0", compact ? "min-w-0 max-w-full truncate" : "shrink-0")}
      >
        {label}
      </Badge>
    </span>
  );
}
