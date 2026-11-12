import { Loader2 } from "lucide-react";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { TreeRow } from "@/components/common/TreeRow";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { displayProjectTitle } from "../lib/display-project-title";
import { isAwaitingDirection, projectAttention, threadTime } from "../lib/thread-list";

/** 左栏项目行：标题 + 相对时间；仅等人时强调点，运行中转圈。 */
export function ProjectThreadGroup({ project, selected, onSelect }: {
  project: ProjectDetail; selected: boolean; onSelect: () => void;
}) {
  const attention = projectAttention(project);
  const waitingLabel = Object.values(project.stages).some(stage => stage.status === "pending_review")
    ? "待你审阅"
    : isAwaitingDirection(project)
      ? "待你选择方向"
      : null;

  return (
    <li>
      <TreeRow asChild active={selected} data-project-item="true" className="w-full">
        <Button variant="ghost" className="h-auto w-full min-w-0 justify-start gap-1.5" onClick={onSelect}
          aria-current={selected ? "page" : undefined}>
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-ui",
              selected ? "font-semibold text-foreground" : "font-normal text-sidebar-foreground/80",
            )}
          >
            {displayProjectTitle(project.title || "未命名项目")}
          </span>
          <span className="text-muted-foreground/80 flex shrink-0 items-center gap-1.5 font-mono text-2xs">
            <span>{threadTime(project.updated_at)}</span>
            {attention === "running" ? (
              <Loader2 className="text-primary size-3 animate-spin" aria-label="运行中" />
            ) : attention === "waiting" && waitingLabel ? (
              <span
                className="bg-primary size-1.5 shrink-0 rounded-full"
                title={waitingLabel}
                aria-label={waitingLabel}
              />
            ) : null}
          </span>
        </Button>
      </TreeRow>
    </li>
  );
}
