import { FileText, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatChatMessageTime } from "../lib/labels";

export function UserMessage({
  text,
  at,
  skillId,
  refs,
  className,
}: {
  text: string;
  at?: string;
  skillId?: string;
  refs?: readonly string[];
  className?: string;
}) {
  const time = at ? formatChatMessageTime(at) : null;
  return (
    <div className={cn("flex flex-col items-end gap-1 pl-10 sm:pl-16", className)}>
      {(skillId || (refs && refs.length > 0)) ? (
        <div className="flex max-w-[85%] flex-wrap justify-end gap-1">
          {skillId ? (
            <span className="bg-surface-2 border-hairline text-muted-foreground inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-2xs">
              <Sparkles className="size-3 shrink-0" aria-hidden />
              <span>/{skillId}</span>
            </span>
          ) : null}
          {refs?.map(ref => (
            <span
              key={ref}
              className="bg-surface-2 border-hairline text-muted-foreground inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-2xs"
            >
              <FileText className="size-3 shrink-0" aria-hidden />
              <span>{ref}</span>
            </span>
          ))}
        </div>
      ) : null}
      <div className="bg-bubble-user border-hairline max-w-[85%] rounded-2xl rounded-tr-xs border px-4 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap text-foreground">
        {text}
      </div>
      {time ? (
        <time dateTime={at} title={time.full} className="text-muted-foreground/80 px-1 text-2xs tabular-nums">
          {time.label}
        </time>
      ) : null}
    </div>
  );
}
