import { AlertCircle, Info, Layers } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function BoardStaleBanner({
  onReassemble,
  disabled,
  disabledReason,
  basedOnLatest,
}: {
  onReassemble?: () => void;
  disabled?: boolean;
  disabledReason?: string | null;
  /** 当前查看版本已与最新上游一致时，仅提示 */
  basedOnLatest?: boolean;
}) {
  if (basedOnLatest) {
    return (
      <Alert
        variant="info"
        aria-label="待重拼提醒"
        className="flex items-start gap-2.5 border border-info/40 [&>svg]:static [&>svg]:left-auto [&>svg]:top-auto [&>svg+div]:translate-y-0"
      >
        <Info className="size-4 shrink-0" />
        <AlertTitle className="min-w-0 flex-1 text-foreground">
          已带入最新设定集外观，审阅后采用即可。
        </AlertTitle>
      </Alert>
    );
  }

  return (
    <Alert
      variant="warning"
      aria-label="待重拼提醒"
      className="flex flex-wrap items-start gap-x-2.5 gap-y-2 border border-warning/40 [&>svg]:static [&>svg]:left-auto [&>svg]:top-auto [&>svg+div]:translate-y-0"
    >
      <AlertCircle className="size-4 shrink-0" />
      <div className="min-w-0 flex-1 basis-48 space-y-1">
        <AlertTitle className="text-foreground">
          上游设定或剧本已更新，当前拼装分镜板已过期（待重拼）。
        </AlertTitle>
        <AlertDescription className="text-muted-foreground text-xs leading-relaxed">
          保留各镜头的景别、动作与镜头描写，由程序直接代入最新设定集与剧本重新拼装。此步不调用 AI。
        </AlertDescription>
      </div>
      <Button
        type="button"
        size="sm"
        disabled={disabled || !onReassemble}
        title={disabledReason ?? undefined}
        onClick={() => onReassemble?.()}
        className="h-8 shrink-0 gap-1.5 px-3 text-xs"
      >
        <Layers className="size-3.5" aria-hidden />
        <span>重新拼装</span>
      </Button>
    </Alert>
  );
}
