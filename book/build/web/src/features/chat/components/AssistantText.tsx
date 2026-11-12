import { Bot } from "lucide-react";
import { formatLocalDateTime } from "@/lib/format/date-time.js";
import { cn } from "@/lib/utils";

export function AssistantText({
  text,
  at,
  streaming,
  showHeader = true,
  className,
}: {
  text: string;
  at?: string;
  streaming?: boolean;
  showHeader?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-start gap-1 w-full max-w-2xl pr-4 sm:pr-8", className)}>
      {showHeader && (
        <div className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
          <Bot className="size-3.5 text-muted-foreground/80 shrink-0" />
          <span className="font-medium text-foreground/80">织影助手</span>
          {at && (
            <time dateTime={at} className="text-muted-foreground/70 text-xs">
              {formatLocalDateTime(at)}
            </time>
          )}
        </div>
      )}
      <div className="text-foreground px-1 text-sm leading-relaxed whitespace-pre-wrap break-words">
        {text}
        {streaming && (
          <span className="bg-primary ml-1 inline-block h-3.5 w-1.5 animate-pulse align-middle" />
        )}
      </div>
    </div>
  );
}
