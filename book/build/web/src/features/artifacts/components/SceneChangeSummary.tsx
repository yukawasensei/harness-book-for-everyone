import { useState } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

const PREVIEW_LIMIT = 3;

/** 场次/改动摘要列表；超过 3 行折叠为「再显示 N 项」。 */
export function SceneChangeSummary({
  lines,
  className,
}: {
  lines: string[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  if (!lines.length) return null;

  const head = lines.slice(0, PREVIEW_LIMIT);
  const rest = lines.slice(PREVIEW_LIMIT);
  const hidden = rest.length;

  return (
    <div className={cn("text-muted-foreground space-y-1 text-xs leading-relaxed", className)}>
      <ul className="space-y-0.5">
        {head.map(line => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {hidden > 0 ? (
        <Collapsible open={open} onOpenChange={setOpen}>
          <CollapsibleContent>
            <ul className="mt-0.5 space-y-0.5">
              {rest.map(line => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </CollapsibleContent>
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="text-primary hover:underline mt-1 text-[11px]"
            >
              {open ? "收起" : `再显示 ${hidden} 项`}
            </button>
          </CollapsibleTrigger>
        </Collapsible>
      ) : null}
    </div>
  );
}
