import { AlertTriangle, Layers } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function BoardStaleBanner({
  onReassemble,
  disabled,
  disabledReason,
}: {
  onReassemble?: () => void;
  disabled?: boolean;
  disabledReason?: string | null;
}) {
  return (
    <Alert
      variant="warning"
      aria-label="待更新提醒"
      className="flex items-start gap-2.5 border border-warning/40 [&>svg]:static [&>svg]:left-auto [&>svg]:top-auto [&>svg+div]:translate-y-0"
    >
      <AlertTriangle className="size-4 shrink-0" />
      <div className="min-w-0 flex-1 space-y-1">
        <AlertTitle className="text-foreground">
          设定集已更新（如修改了角色或场景外观），当前分镜板使用的是旧外观描述。
        </AlertTitle>
        <AlertDescription className="text-muted-foreground text-[11px] leading-relaxed">
          保留各镜头的景别、动作与镜头描写，由程序直接代入最新设定集外观生成新版本。此步不调用 AI，生成后仍需你采用确认。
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
        <Layers className="size-3.5" />
        <span>重新拼装</span>
      </Button>
    </Alert>
  );
}
