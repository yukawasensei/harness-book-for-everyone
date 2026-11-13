import { useState } from "react";
import { CheckCircle2, AlertCircle, Circle, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMotionPresets } from "@/hooks/use-motion-presets";
import { TechnicalDetails } from "@/components/common/TechnicalDetails";
import { AgentOrb } from "@/components/common/AgentOrb";
import { cn } from "@/lib/utils";
import { formatToolArgs } from "../lib/format-tool-args.js";
import { resolveStepDuration, type ToolStepItem } from "../lib/tool-step-models.js";

export function ToolStepRow({ step }: { step: ToolStepItem }) {
  const [open, setOpen] = useState(false);
  const { expandHeight } = useMotionPresets();
  const stepDuration = resolveStepDuration(step);
  const formatted = formatToolArgs(step.args ?? step.args_summary);
  const resultText =
    step.error ||
    (typeof step.result === "string"
      ? step.result
      : step.result
      ? JSON.stringify(step.result, null, 2)
      : "");
  const hasDetails = formatted.lines.length > 0 || Boolean(formatted.technical) || Boolean(resultText);

  return (
    <div className="w-full text-ui">
      <button
        type="button"
        disabled={!hasDetails}
        onClick={() => {
          if (hasDetails) setOpen(prev => !prev);
        }}
        className={cn(
          "flex w-full items-center justify-between gap-2 py-1.5 px-2 rounded-md text-left transition-colors min-h-[32px]",
          hasDetails ? "hover:bg-muted/35 cursor-pointer" : "cursor-default",
        )}
        aria-expanded={hasDetails ? open : undefined}
      >
        <div className="flex min-w-0 items-center gap-2">
          {step.status === "running" && <AgentOrb size="sm" aria-label="正在执行" className="shrink-0" />}
          {step.status === "success" && <CheckCircle2 className="size-3 text-muted-foreground/60 shrink-0" />}
          {step.status === "error" && <AlertCircle className="size-3 text-warning-text shrink-0" />}
          {step.status === "unknown" && <Circle className="size-3 text-muted-foreground/40 shrink-0" />}
          <span className="font-mono text-ui text-foreground/90 shrink-0">{step.displayName}</span>
          {step.shortSummary && <span className="text-muted-foreground text-xs truncate">{step.shortSummary}</span>}
          {step.status === "error" && <span className="text-warning-text text-xs shrink-0 font-medium">被拒绝</span>}
          {step.isSelfCorrectionRetry && <span className="text-muted-foreground text-xs shrink-0">重试通过</span>}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {stepDuration && (
            <span className="text-2xs font-mono text-muted-foreground/70 tabular-nums">{stepDuration}</span>
          )}
          {hasDetails && (
            <ChevronDown
              className={cn("size-3 text-muted-foreground/50 shrink-0 transition-transform duration-moderate ease-fluid", open && "rotate-180")}
            />
          )}
        </div>
      </button>
      <AnimatePresence initial={false}>
        {hasDetails && open && (
          <motion.div
            {...expandHeight}
            className="overflow-hidden"
          >
            <div className="ml-3.5 pl-4 pr-1 py-1.5 space-y-2 border-l border-border/30 text-2xs text-muted-foreground">
              {formatted.lines.length > 0 && (
                <div className="space-y-1 rounded bg-muted/30 border border-border/20 p-2 text-foreground">
                  {formatted.lines.map(line => (
                    <div key={line.label} className="whitespace-pre-wrap break-all">
                      <span className="text-muted-foreground">{line.label}：</span>
                      {line.value}
                    </div>
                  ))}
                </div>
              )}
              {formatted.technical && (
                <TechnicalDetails label="技术详情">
                  <pre className="max-h-32 overflow-x-auto font-mono text-2xs whitespace-pre-wrap break-all">
                    {formatted.technical}
                  </pre>
                </TechnicalDetails>
              )}
              {resultText && (
                <div className="space-y-1">
                  <span className="font-medium text-foreground">{step.status === "error" ? "失败原因" : "执行结果"}</span>
                  <pre
                    className={cn(
                      "max-h-32 overflow-x-auto rounded border p-2 font-mono text-2xs whitespace-pre-wrap break-all",
                      step.status === "error" ? "bg-warning-subtle/40 border-warning-subtle text-warning-text" : "bg-muted/30 border-border/20 text-foreground",
                    )}
                  >
                    {resultText}
                  </pre>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
