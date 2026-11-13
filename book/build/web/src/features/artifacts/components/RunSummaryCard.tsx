import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { ProjectDetail, RunInfo, RunResult } from "../../../../../src/server/protocol.js";
import type { Stage } from "../../../../../src/contracts/index.js";
import { formatLocalDateTime } from "@/lib/format/date-time.js";
import { cn } from "@/lib/utils";
import { TechnicalDetails } from "@/components/common/TechnicalDetails";
import { ErrorDetails } from "./ErrorDetails";
import { stageNames, type LiveRow, currentRunDisplay, scriptProgress } from "../lib/presentation.js";

function formatRunUsageLine(durationMs: number, usage?: { totalTokens: number; cost: { total: number } }) {
  const seconds = (durationMs / 1000).toFixed(1);
  const tokens = usage == null ? "用量暂无数据" : `用量约 ${usage.totalTokens} 个 token`;
  const cost = usage == null
    ? "估算费用暂无数据"
    : `估算费用约 ${usage.cost.total} 美元（按配置的价格估算，不是实际账单）`;
  return `本阶段耗时 ${seconds} 秒 · ${tokens} · ${cost}`;
}

export function RunSummaryCard({
  project, stage, running, implemented = true, rows = [], defaultOpen, allowAdopted = false, className,
}: {
  project: ProjectDetail | null;
  stage?: Stage;
  running?: RunInfo | null | undefined;
  implemented?: boolean;
  rows?: LiveRow[];
  defaultOpen?: boolean;
  allowAdopted?: boolean;
  className?: string;
}) {
  const activeStage = stage ?? running?.stage ?? project?.last_run?.stage;
  const state = activeStage ? project?.stages[activeStage] : undefined;
  const isAdopted = !allowAdopted && state?.status === "adopted";
  const summary = running || (implemented && !isAdopted && (!stage || project?.last_run?.stage === stage))
    ? currentRunDisplay(running, project?.last_run) : null;
  const displayRun: RunInfo | RunResult | null | undefined = running ?? project?.last_run;
  const progress = scriptProgress(running, rows);
  if (!summary) return null;
  return (
    <Collapsible
      defaultOpen={defaultOpen}
      className={cn("min-w-0 border-t border-border/60 pt-3 text-xs text-muted-foreground", className)}
    >
      <CollapsibleTrigger className="group flex min-h-list-row w-full min-w-0 items-center gap-1 text-left hover:text-foreground cursor-pointer select-none">
        <ChevronDown className="size-3.5 shrink-0 transition-transform duration-moderate ease-fluid group-data-[state=open]:rotate-180" />
        <span className={cn("truncate text-ui font-medium", summary.failed && "text-destructive")}>
          {running ? "当前运行" : "最近运行"}：{stageNames[summary.stage]} · {summary.text}{progress ? ` · ${progress}` : ""}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-1 pt-2">
        {displayRun && <p className="text-muted-foreground text-xs">运行开始：<time dateTime={displayRun.started_at}>{formatLocalDateTime(displayRun.started_at)}</time></p>}
        {summary.stopReason && <TechnicalDetails><p>运行标记：<code>stop_reason={summary.stopReason}</code></p></TechnicalDetails>}
        {project?.last_run && !running && project.last_run.duration_ms !== undefined && (
          <p className="text-muted-foreground text-xs">
            {formatRunUsageLine(project.last_run.duration_ms, project.last_run.usage)}
          </p>
        )}
        <ErrorDetails errors={summary.errors} />
      </CollapsibleContent>
    </Collapsible>
  );
}
