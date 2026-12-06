import { useMemo } from "react";
import { markdownBlocks, MarkdownToken } from "@/features/rating";
import { cn } from "@/lib/utils";
import { formatChatMessageTime } from "../lib/labels";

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
  const blocks = useMemo(() => markdownBlocks(text), [text]);
  const time = at ? formatChatMessageTime(at) : null;
  return (
    <div className={cn("flex flex-col items-start gap-1 w-full max-w-2xl pr-4 sm:pr-8", className)}>
      {showHeader && (
        <div className="flex items-center gap-1.5 text-ui text-muted-foreground">
          <span className="font-medium text-foreground/85">织影助手</span>
          {time && (
            <time dateTime={at} title={time.full} className="text-muted-foreground/70 text-2xs tabular-nums">
              {time.label}
            </time>
          )}
        </div>
      )}
      <div className="text-foreground text-sm leading-[1.65] break-words [&_code]:text-sm [&_p]:leading-[inherit]">
        <div className="space-y-3">
          {blocks.map(({ token }, index) => <MarkdownToken key={index} token={token} />)}
        </div>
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
