import { useState } from "react";
import { AlertCircle, ChevronDown, Loader2 } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { SELF_CORRECTION_TITLE, selfCorrectionDetail } from "@/features/artifacts";
import { cn } from "@/lib/utils";
import type { ToolStepGroup as ToolStepGroupModel } from "../lib/tool-step-models.js";
import { ToolStepRow } from "./ToolStepRow";

export function ToolStepGroup({
  group,
  defaultOpen,
  duration: durationProp,
  className,
}: {
  group: ToolStepGroupModel;
  defaultOpen?: boolean;
  /** 可选耗时，未传时优先读取 group.duration */
  duration?: string;
  className?: string;
}) {
  const isRunning = group.status === "running";
  const isError = group.status === "error";
  const [open, setOpen] = useState(defaultOpen ?? isRunning);
  const duration = durationProp ?? group.duration;

  // 折叠时文案：运行态显示当前步骤与进行中；真实失败显示错误文案；完成态（含已自动修正）显示一行中性灰「处理了 N 步」
  const collapsedLabel = isRunning
    ? group.title
    : isError
    ? group.title
    : `处理了 ${group.steps.length} 步`;

  return (
    <div className={cn("w-full max-w-2xl py-0.5", className)}>
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className={cn(
              "flex w-full items-center justify-between gap-2 px-3 py-1.5 rounded-md border text-left transition-colors cursor-pointer select-none text-xs",
              isError
                ? "border-destructive/30 bg-destructive-subtle/20 text-destructive-text hover:bg-destructive-subtle/30"
                : "border-border/50 bg-muted/15 hover:bg-muted/30 text-muted-foreground hover:text-foreground",
            )}
            aria-expanded={open}
          >
            <div className="flex min-w-0 items-center gap-1.5">
              {isRunning && <Loader2 className="size-3.5 text-foreground animate-spin shrink-0" />}
              {isError && <AlertCircle className="size-3.5 text-destructive shrink-0" />}
              <span className="truncate">{collapsedLabel}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {duration && (
                <span className="text-2xs font-mono text-muted-foreground/70">{duration}</span>
              )}
              <ChevronDown
                className={cn(
                  "size-3.5 text-muted-foreground/60 transition-transform duration-moderate ease-fluid",
                  open && "rotate-180",
                )}
              />
            </div>
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="mt-1 pl-2 space-y-1">
            {group.selfCorrection && (
              <div className="my-1.5 rounded border border-warning-subtle bg-warning-subtle/30 px-2.5 py-2 text-xs">
                <div className="flex items-center gap-1.5 font-medium text-warning-text text-xs">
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
