import type { ReactNode } from "react";
import type { WorkspaceProject } from "@server/protocol";
import { AgentOrb } from "@/components/common/AgentOrb";
import { StatusIndicator } from "@/components/common/StatusIndicator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { displayProjectTitle } from "../lib/display-project-title";
import { formatRelativeTime, projectAttention } from "../lib/project-groups";
import { ProjectRowMenu } from "./ProjectRowMenu";

/** 左栏项目行：标题 + 相对时间 + 运行/待处理标记 + 悬停操作菜单。 */
export function ProjectRow({
  project,
  selected,
  onSelect,
  onRename,
  onDelete,
  runningIndicator,
}: {
  project: WorkspaceProject;
  selected: boolean;
  onSelect: () => void;
  onRename?: (id: string, title: string) => Promise<void> | void;
  onDelete?: (id: string) => Promise<void> | void;
  runningIndicator?: ReactNode;
}) {
  const attention = projectAttention(project);
  const title = displayProjectTitle(project.title || "未命名项目");
  const hasMenu = Boolean(onRename && onDelete);

  return (
    <li
      data-project-id={project.id}
      className={cn(
        "group/row relative flex min-h-list-row items-center gap-1 rounded-lg transition-colors duration-fast ease-fluid",
        selected
          ? "bg-surface-3 text-foreground shadow-session-active"
          : "text-sidebar-foreground/75 hover:bg-accent hover:text-foreground",
      )}
    >
      {selected ? (
        <span
          aria-hidden="true"
          className="bg-foreground absolute top-2 bottom-2 left-1 w-0.5 rounded-full"
        />
      ) : null}

      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            data-project-item="true"
            onClick={onSelect}
            aria-current={selected ? "page" : undefined}
            className={cn(
              "flex min-h-list-row min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg py-1 pr-1.5 pl-3 text-left outline-none focus-visible:ring-1 focus-visible:ring-ring",
              selected ? "font-medium" : "font-normal",
            )}
          >
            <span className="text-ui min-w-0 flex-1 truncate">{title}</span>
            <span className="text-muted-foreground relative flex shrink-0 items-center gap-1.5 font-mono text-2xs">
              <span className={cn(hasMenu && "group-hover/row:hidden group-focus-within/row:hidden")}>
                {formatRelativeTime(project.updated_at)}
              </span>
              {attention === "running" ? (
                <span role="img" aria-label="运行中" className="inline-flex size-3 shrink-0 items-center justify-center">
                  {runningIndicator ?? <AgentOrb size={12} aria-label="" role="presentation" />}
                </span>
              ) : attention === "waiting" ? (
                <span
                  role="img"
                  aria-label="待处理"
                  title="待处理"
                  className="inline-flex size-3 shrink-0 items-center justify-center"
                >
                  <span aria-hidden className="pointer-events-none inline-flex">
                    <StatusIndicator value={{ kind: "process", status: "waiting" }} showLabel={false} />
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
          ) : attention === "waiting" ? (
            <span className="text-muted-foreground ml-1.5">· 待处理</span>
          ) : null}
        </TooltipContent>
      </Tooltip>

      {hasMenu ? (
        <div className="shrink-0 pr-1">
          <ProjectRowMenu
            project={project}
            title={title}
            onRename={onRename!}
            onDelete={onDelete!}
          />
        </div>
      ) : null}
    </li>
  );
}
