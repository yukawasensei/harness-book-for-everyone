import { AlertCircle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type SystemNoticeType = "error" | "quota" | "stale" | "interrupted" | "info";

export function SystemNotice({
  type = "info",
  title,
  message,
  action,
  secondaryAction,
  className,
}: {
  type?: SystemNoticeType;
  title: string;
  message?: string;
  action?: { label: string; onClick: () => void; disabled?: boolean };
  secondaryAction?: { label: string; onClick: () => void; disabled?: boolean };
  className?: string;
}) {
  // 阶段推进等常规通知：轻量单行，去卡片框、去 ⓘ 图标、文字中性灰 text-ui muted
  if (type === "info") {
    return (
      <div
        className={cn(
          "flex items-center gap-2 py-1 text-ui text-muted-foreground select-none",
          className,
        )}
        role="status"
      >
        <span className="truncate">{title}</span>
        {message && (
          <span className="text-xs text-muted-foreground/75 truncate">· {message}</span>
        )}
        {action && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={action.onClick}
            className="h-6 px-2 text-xs text-foreground hover:bg-muted ml-auto cursor-pointer"
          >
            {action.label}
          </Button>
        )}
      </div>
    );
  }

  // 警告、配额、错误类通知：醒目警示色横幅，但去大灰框与沉重卡片阴影；用户主动停止用中性样式
  const isDestructive = type === "error";
  const isWarning = type === "quota" || type === "stale";
  const isNeutral = type === "interrupted";

  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-md px-3 py-2 text-xs border max-w-lg w-full transition-colors",
        isDestructive && "border-destructive/30 bg-destructive-subtle/30 text-destructive-text",
        isWarning && "border-warning/30 bg-warning-subtle/30 text-warning-text",
        isNeutral && "border-border bg-muted/40 text-muted-foreground",
        className,
      )}
      role="alert"
    >
      <div className="mt-0.5 shrink-0">
        {type === "error" && <AlertCircle className="size-3.5 text-destructive" />}
        {type === "quota" && <Clock className="size-3.5 text-warning-text" />}
        {type === "stale" && <AlertCircle className="size-3.5 text-warning-text" />}
        {type === "interrupted" && <AlertCircle className="size-3.5 text-muted-foreground" />}
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="text-ui font-medium leading-tight text-foreground">{title}</div>
        {message && (
          <p className="text-xs leading-relaxed opacity-90 whitespace-pre-wrap break-words">
            {message}
          </p>
        )}
        {(action || secondaryAction) && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {action && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={action.disabled}
                onClick={action.onClick}
                className="h-6.5 px-2.5 text-xs cursor-pointer"
              >
                {action.label}
              </Button>
            )}
            {secondaryAction && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={secondaryAction.disabled}
                onClick={secondaryAction.onClick}
                className="h-6.5 px-2.5 text-xs cursor-pointer"
              >
                {secondaryAction.label}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
