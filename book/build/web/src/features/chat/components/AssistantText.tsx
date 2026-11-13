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
        <div className="flex items-center gap-1.5 px-1 text-ui text-muted-foreground">
          <Bot className="size-3.5 text-muted-foreground/80 shrink-0" />
          <span className="font-medium text-foreground/85">织影助手</span>
          {at && (
            <time dateTime={at} className="text-muted-foreground/70 text-2xs tabular-nums">
              {formatLocalDateTime(at)}
            </time>
          )}
        </div>
      )}
      <div className="text-foreground px-1 text-sm leading-[1.65] whitespace-pre-wrap break-words">
        {text}
        {streaming && (
          <span
            className="inline-block w-[2px] h-[1.1em] bg-foreground ml-1 align-[-0.15em]"
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  );
}
