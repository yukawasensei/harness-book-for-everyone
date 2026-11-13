import type { ReactNode } from "react";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { AgentOrb } from "@/components/common/AgentOrb";
import { StatusIndicator } from "@/components/common/StatusIndicator";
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
  const waitingLabel = Object.values(project.stages).some(stage => stage.status === "pending_review")
    ? "待你审阅"
    : isAwaitingDirection(project)
      ? "待你选择方向"
      : null;

  return (
    <li className="relative" data-project-id={project.id}>
      <button type="button" data-project-item="true"
        className="relative flex min-h-list-row w-full min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-left outline-none focus-visible:ring-1 focus-visible:ring-ring"
        onClick={onSelect}
        aria-current={selected ? "page" : undefined}>
        {highlight}
        <span
          className={cn(
            "relative min-w-0 flex-1 truncate text-ui",
            selected ? "font-semibold text-foreground" : "font-normal text-sidebar-foreground/80",
          )}
        >
          {displayProjectTitle(project.title || "未命名项目")}
        </span>
        <span className="text-muted-foreground/80 relative flex shrink-0 items-center gap-1.5 font-mono text-2xs">
          <span>{threadTime(project.updated_at)}</span>
          {attention === "running" ? (
            <span role="img" aria-label="运行中" className="inline-flex size-3 shrink-0 items-center justify-center">
              {runningIndicator ?? <AgentOrb size={12} aria-label="" role="presentation" />}
            </span>
          ) : attention === "waiting" && waitingLabel ? (
            <span role="img" aria-label={waitingLabel} title={waitingLabel}>
              <span aria-hidden className="pointer-events-none inline-flex"><StatusIndicator value={{ kind: "process", status: "pending_review" }} showLabel={false} /></span>
            </span>
          ) : null}
        </span>
      </button>
    </li>
  );
}
