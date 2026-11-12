import { useState } from "react";
import { CheckCircle2, AlertTriangle, AlertCircle, Loader2, ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { SELF_CORRECTION_TITLE, selfCorrectionDetail } from "@/features/artifacts";
import { cn } from "@/lib/utils";
import type { ToolStepGroup as ToolStepGroupModel } from "../lib/tool-step-models.js";
import { ToolStepRow } from "./ToolStepRow";

export function ToolStepGroup({
  group,
  defaultOpen,
  className,
}: {
  group: ToolStepGroupModel;
  defaultOpen?: boolean;
  className?: string;
}) {
  const isRunning = group.status === "running";
  const [open, setOpen] = useState(defaultOpen ?? isRunning);

  const [mainTitle, warningPart] = group.status === "warning" && group.title.includes(" · 其中")
    ? group.title.split(" · 其中")
    : [group.title, undefined];

  return (
    <div className={cn("w-full max-w-2xl py-0.5", className)}>
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className={cn(
              "flex w-full items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-left transition-colors cursor-pointer select-none text-xs",
              group.status === "warning"
                ? "bg-warning-subtle/40 hover:bg-warning-subtle/60 text-foreground"
                : group.status === "error"
                ? "bg-destructive-subtle/40 hover:bg-destructive-subtle/60 text-foreground"
                : "hover:bg-muted/35 text-muted-foreground hover:text-foreground",
            )}
          >
            <div className="flex min-w-0 items-center gap-2">
              {group.status === "running" && <Loader2 className="size-3.5 text-foreground animate-spin shrink-0" />}
              {group.status === "success" && <CheckCircle2 className="size-3.5 text-muted-foreground/60 shrink-0" />}
              {group.status === "warning" && <AlertTriangle className="size-3.5 text-warning-text shrink-0" />}
              {group.status === "error" && <AlertCircle className="size-3.5 text-destructive-text shrink-0" />}
              <span className="truncate text-xs font-medium">
                {mainTitle}
                {warningPart && <span className="text-warning-text font-normal"> · 其中{warningPart}</span>}
              </span>
            </div>
            <ChevronDown
              className={cn("size-3.5 text-muted-foreground/60 shrink-0 transition-transform duration-moderate ease-fluid", open && "rotate-180")}
            />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="mt-1 pl-2 space-y-1">
            {group.selfCorrection && (
              <div className="my-1.5 rounded border border-warning-subtle bg-warning-subtle/30 px-2.5 py-2 text-xs">
                <div className="flex items-center gap-1.5 font-medium text-warning-text text-xs">
                  <AlertTriangle className="size-3.5 shrink-0" />
                  <span>{SELF_CORRECTION_TITLE}</span>
                </div>
                <p className="mt-1 text-muted-foreground text-xs leading-relaxed">
                  {selfCorrectionDetail(group.selfCorrection.reason, group.selfCorrection.attempts)}
                </p>
              </div>
            )}
            <div className="space-y-1 pt-0.5">
              {group.steps.map(step => (
                <ToolStepRow key={step.id} step={step} />
              ))}
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
