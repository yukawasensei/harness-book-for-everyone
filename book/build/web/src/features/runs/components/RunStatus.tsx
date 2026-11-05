import { Badge } from "@/components/ui/badge";
import { stopReason } from "../lib/stop-reason";

/** 与 StatusIndicator 一致的语义色小点；错误独立于最终是否交稿。 */
export function RunStatus({ reason, hasErrors = false }: { reason: string | null; hasErrors?: boolean }) {
  const status = stopReason(reason);
  const variant = status.tone === "muted" ? "secondary" : status.tone;
  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      {hasErrors && <span title="记录含错误" className="inline-flex items-center">
        <span className="size-1.5 rounded-full bg-destructive" aria-hidden />
        <span className="sr-only">记录含错误</span>
      </span>}
      <Badge variant={variant} className="text-2xs shrink-0 px-1.5 py-0">{status.label}</Badge>
    </span>
  );
}
