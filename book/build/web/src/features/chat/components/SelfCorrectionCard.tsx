import { useState, type ReactNode } from "react";
import { AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { SELF_CORRECTION_TITLE, selfCorrectionDetail } from "@/features/artifacts";
import { cn } from "@/lib/utils";

export function SelfCorrectionCard({
  reason,
  attempts = 2,
  children,
  className,
}: {
  reason: string;
  attempts?: number;
  children?: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={cn("max-w-lg w-full rounded-lg border border-warning-subtle bg-warning-subtle/30", className)}
    >
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-warning-subtle/50 transition-colors cursor-pointer select-none"
        >
          <AlertTriangle className="size-3.5 text-warning-text mt-0.5 shrink-0" />
          <span className="min-w-0 flex-1 text-xs font-medium text-foreground leading-relaxed">
            {SELF_CORRECTION_TITLE}
          </span>
          {open
            ? <ChevronUp className="size-3.5 text-muted-foreground shrink-0 mt-0.5" />
            : <ChevronDown className="size-3.5 text-muted-foreground shrink-0 mt-0.5" />}
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="border-t border-warning-subtle px-3 py-2.5 space-y-2.5">
          <p className="text-muted-foreground text-xs leading-relaxed">
            {selfCorrectionDetail(reason, attempts)}
          </p>
          {children && <div className="space-y-1.5">{children}</div>}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
