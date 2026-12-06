import type { ReactNode } from "react";
import { Menu, PanelRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { displayProjectTitle } from "@/features/sessions";
import { cn } from "@/lib/utils";

/** 中栏头：项目名（全界面唯一）；右侧仅断连警告与窄屏 Sheet 入口。左右栏开关分别固定在左栏顶部与窗口右上角。 */
export function CenterRailHeader({
  projectTitle,
  rightCollapsed,
  hasProject = true,
  connectionWarning,
  narrowSessionsSlot,
  narrowArtifactsSlot,
  className,
}: {
  projectTitle?: string;
  rightCollapsed?: boolean;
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
    <div
      className={cn(
        "flex h-11 shrink-0 items-center justify-between gap-2 px-panel",
        hasProject && rightCollapsed && "lg:pr-13",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-1">
        {narrowSessionsSlot}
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
      </div>
    </div>
  );
}

/** 中栏：栏头 + 居中内容区。 */
export function CenterRailColumn({
  children,
  projectTitle,
  rightCollapsed,
  hasProject = true,
  connectionWarning,
  onOpenSessions,
  onOpenArtifacts,
}: {
  children: ReactNode;
  projectTitle?: string;
  rightCollapsed?: boolean;
  hasProject?: boolean;
  connectionWarning?: string | null;
  onOpenSessions?: () => void;
  onOpenArtifacts?: () => void;
}) {
  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden">
      <CenterRailHeader
        projectTitle={projectTitle}
        rightCollapsed={rightCollapsed}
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
              <PanelRight className="size-4" /> 工作区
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
