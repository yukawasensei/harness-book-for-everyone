import { useState } from "react";
import { AlertCircle, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { fast, fastExit } from "@/lib/motion";
import { useMotionPresets } from "@/hooks/use-motion-presets";
import { AgentOrb } from "@/components/common/AgentOrb";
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
  const { expandHeight } = useMotionPresets();

  // 最近一步短句（1-2 行，新句进入时上一句淡出上移）
  const latestStep = group.steps.length > 0 ? group.steps[group.steps.length - 1] : null;
  const recentSentence = isRunning && latestStep
    ? latestStep.shortSummary
      ? `${latestStep.displayName}：${latestStep.shortSummary}`
      : `${latestStep.displayName}…`
    : null;

  // 折叠时文案：运行态显示当前动作；真实失败显示错误文案；完成态（含已自动修正）收为中性灰「处理了 N 步」
  const collapsedLabel = isRunning
    ? group.title
    : isError
    ? group.title
    : `处理了 ${group.steps.length} 步`;

  return (
    <div className={cn("w-full max-w-2xl py-0.5", className)}>
      <button
        type="button"
        onClick={() => setOpen(prev => !prev)}
        className={cn(
          "flex w-full items-center justify-between gap-2 px-2 py-1.5 rounded-md text-left transition-colors cursor-pointer select-none text-ui min-h-list-row",
          isError
            ? "bg-destructive-subtle/20 text-destructive-text hover:bg-destructive-subtle/30"
            : "text-muted-foreground hover:text-foreground hover:bg-muted/30",
        )}
        aria-expanded={open}
      >
        <div className="flex min-w-0 items-center gap-2 flex-1">
          {isRunning && <AgentOrb size="sm" aria-label="正在执行步骤" className="shrink-0" />}
          {isError && <AlertCircle className="size-3.5 text-destructive shrink-0" />}

          <div className="flex flex-col min-w-0 flex-1 justify-center">
            <span
              className={cn(
                "truncate",
                isRunning
                  ? "font-medium bg-gradient-to-r from-muted-foreground via-foreground to-muted-foreground bg-[length:200%_100%] bg-clip-text text-transparent animate-pulse"
                  : isError
                  ? "font-medium text-destructive-text"
                  : "text-muted-foreground",
              )}
            >
              {collapsedLabel}
            </span>

            {recentSentence && (
              <div className="relative overflow-hidden h-4.5 mt-0.5">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.div
                    key={latestStep?.id ?? recentSentence}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4, transition: fastExit }}
                    transition={fast}
                    className="text-xs text-muted-foreground/80 truncate leading-tight"
                  >
                    {recentSentence}
                  </motion.div>
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 self-center">
          {duration && (
            <span className="text-2xs font-mono text-muted-foreground/70 tabular-nums">· {duration}</span>
          )}
          <ChevronDown
            className={cn(
              "size-3.5 text-muted-foreground/60 transition-transform duration-moderate ease-fluid",
              open && "rotate-180",
            )}
          />
        </div>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            {...expandHeight}
            className="overflow-hidden"
          >
            <div className="mt-1 ml-2.5 pl-3 border-l border-border/40 space-y-1">
              {group.selfCorrection && (
                <div className="my-1.5 rounded border border-border/60 bg-muted/30 px-2.5 py-2 text-xs">
                  <div className="flex items-center gap-1.5 font-medium text-foreground/80 text-xs">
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
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
