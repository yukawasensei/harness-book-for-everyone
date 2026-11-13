import type { MouseEventHandler, ReactNode } from "react";
import { Menu, PanelLeft, PanelLeftClose, PanelRight, PanelRightClose } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { displayProjectTitle } from "@/features/sessions";
import { cn } from "@/lib/utils";

/** 中栏头：左栏收展 + 项目名（全界面唯一）；右侧仅断连警告与右栏收展。 */
export function CenterRailHeader({
  projectTitle,
  leftCollapsed,
  onToggleLeft,
  rightCollapsed,
  onToggleRight,
  hasProject = true,
  connectionWarning,
  narrowSessionsSlot,
  narrowArtifactsSlot,
  className,
}: {
  projectTitle?: string;
  leftCollapsed?: boolean;
  onToggleLeft?: MouseEventHandler<HTMLButtonElement>;
  rightCollapsed?: boolean;
  onToggleRight?: () => void;
  hasProject?: boolean;
  /** 仅断连时传入；勿传入「实时事件已连接」类健康态文案。 */
  connectionWarning?: string | null;
  /** <1024 会话 Sheet 入口，由 AppShell 注入。 */
  narrowSessionsSlot?: ReactNode;
  /** <1024 产物 Sheet 入口，由 AppShell 注入。 */
  narrowArtifactsSlot?: ReactNode;
  className?: string;
}) {
  const title = projectTitle ? displayProjectTitle(projectTitle) : undefined;
  return (
    <div className={cn("border-border/80 flex h-11 shrink-0 items-center justify-between gap-2 border-b px-panel", className)}>
      <div className="flex min-w-0 items-center gap-1">
        {narrowSessionsSlot}
        {onToggleLeft ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-foreground hidden size-7 shrink-0 lg:inline-flex"
                aria-label={leftCollapsed ? "展开项目栏" : "收起项目栏"}
                onClick={onToggleLeft}
              >
                {leftCollapsed ? <PanelLeft className="size-4" /> : <PanelLeftClose className="size-4" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{leftCollapsed ? "展开项目栏" : "收起项目栏"}</TooltipContent>
          </Tooltip>
        ) : null}
        {title ? (
          <h2 className="text-ui text-foreground truncate font-medium" title={title}>
            {title}
          </h2>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {connectionWarning ? (
          <span className="text-warning-text text-2xs max-w-[10rem] truncate" role="status">
            {connectionWarning}
          </span>
        ) : null}
        {narrowArtifactsSlot}
        {hasProject && onToggleRight ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-foreground hidden size-7 lg:inline-flex"
                aria-label={rightCollapsed ? "展开工作台" : "收起工作台"}
                onClick={onToggleRight}
              >
                {rightCollapsed ? <PanelRight className="size-4" /> : <PanelRightClose className="size-4" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{rightCollapsed ? "展开工作台" : "收起工作台"}</TooltipContent>
          </Tooltip>
        ) : null}
      </div>
    </div>
  );
}

/** 中栏：栏头 + 居中内容区。 */
export function CenterRailColumn({
  children,
  projectTitle,
  leftCollapsed,
  onToggleLeft,
  rightCollapsed,
  onToggleRight,
  hasProject = true,
  connectionWarning,
  onOpenSessions,
  onOpenArtifacts,
}: {
  children: ReactNode;
  projectTitle?: string;
  leftCollapsed?: boolean;
  onToggleLeft?: MouseEventHandler<HTMLButtonElement>;
  rightCollapsed?: boolean;
  onToggleRight?: () => void;
  hasProject?: boolean;
  connectionWarning?: string | null;
  onOpenSessions?: () => void;
  onOpenArtifacts?: () => void;
}) {
  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden">
      <CenterRailHeader
        projectTitle={projectTitle}
        leftCollapsed={leftCollapsed}
        onToggleLeft={onToggleLeft}
        rightCollapsed={rightCollapsed}
        onToggleRight={onToggleRight}
        hasProject={hasProject}
        connectionWarning={connectionWarning}
        narrowSessionsSlot={
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onOpenSessions}
            className="h-8 gap-1.5 text-ui lg:hidden"
          >
            <Menu className="size-4" /> 会话
          </Button>
        }
        narrowArtifactsSlot={
          hasProject ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onOpenArtifacts}
              className="h-8 gap-1.5 text-ui lg:hidden"
            >
              <PanelRight className="size-4" /> 产物
            </Button>
          ) : null
        }
      />
      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col overflow-hidden">
        {children}
      </div>
    </div>
  );
}
