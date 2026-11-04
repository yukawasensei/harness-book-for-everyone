import { formatLocalDateTime } from "@/lib/format/date-time.js";
import { cn } from "@/lib/utils";

export function UserMessage({
  text,
  at,
  className,
}: {
  text: string;
  at?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-end gap-1 pl-10 sm:pl-16", className)}>
      <div className="bg-secondary/90 text-foreground border-border/70 max-w-[85%] rounded-2xl rounded-tr-xs border px-4 py-2.5 text-sm shadow-xs whitespace-pre-wrap break-words leading-relaxed">
        {text}
      </div>
      {at && (
        <time dateTime={at} className="text-muted-foreground/70 px-1 text-xs">
          {formatLocalDateTime(at)}
        </time>
      )}
    </div>
  );
}
