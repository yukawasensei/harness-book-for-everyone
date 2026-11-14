import type { ReactNode } from "react";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { AgentOrb } from "@/components/common/AgentOrb";
import { StatusIndicator } from "@/components/common/StatusIndicator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { displayProjectTitle } from "../lib/display-project-title";
import { isAwaitingDirection, projectAttention, threadTime } from "../lib/thread-list";

/** 左栏项目行：标题 + 相对时间；仅等人时强调点，运行中转圈。 */
export function ProjectThreadGroup({ project, selected, onSelect, highlight, runningIndicator }: {
  project: ProjectDetail; selected: boolean; onSelect: () => void;
  highlight?: ReactNode;
  /** Replace the visual only; this row owns the position and accessible running label. */
  runningIndicator?: ReactNode;
}) {
  const attention = projectAttention(project);
  const isPendingReview = Object.values(project.stages).some(stage => stage.status === "pending_review");
  const isWaitingDirection = !isPendingReview && isAwaitingDirection(project);
  const waitingLabel = isPendingReview
    ? "待你审阅"
    : isWaitingDirection
      ? "待你选择方向"
      : null;
  const waitingShortLabel = isPendingReview
    ? "待审阅"
    : isWaitingDirection
      ? "待选择"
      : null;
  const title = displayProjectTitle(project.title || "未命名项目");

  return (
    <li className="relative" data-project-id={project.id}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" data-project-item="true"
            className="relative flex min-h-list-row w-full min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-left outline-none focus-visible:ring-1 focus-visible:ring-ring"
            onClick={onSelect}
            aria-current={selected ? "page" : undefined}>
            {highlight}
            <span
              className={cn(
                "relative min-w-0 flex-1 truncate text-ui",
                selected ? "font-semibold text-primary" : "font-normal text-sidebar-foreground/85",
              )}
            >
              {title}
            </span>
            <span className="text-muted-foreground/80 relative flex shrink-0 items-center gap-1.5 font-mono text-2xs">
              <span>{threadTime(project.updated_at)}</span>
              {attention === "running" ? (
                <span role="img" aria-label="运行中" className="inline-flex size-3 shrink-0 items-center justify-center">
                  {runningIndicator ?? <AgentOrb size={12} aria-label="" role="presentation" />}
                </span>
              ) : attention === "waiting" && waitingLabel && waitingShortLabel ? (
                <span
                  role="img"
                  aria-label={waitingLabel}
                  title={waitingShortLabel}
                  className="inline-flex size-3 shrink-0 items-center justify-center"
                >
                  <span aria-hidden className="pointer-events-none inline-flex">
                    <StatusIndicator value={{ kind: "process", status: "pending_review" }} showLabel={false} />
                  </span>
                </span>
              ) : null}
            </span>
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">
          <span>{title}</span>
          {attention === "running" ? (
            <span className="text-muted-foreground ml-1.5">· 运行中</span>
          ) : waitingShortLabel ? (
            <span className="text-muted-foreground ml-1.5">· {waitingShortLabel}</span>
          ) : null}
        </TooltipContent>
      </Tooltip>
    </li>
  );
}
