import type { MouseEventHandler, ReactNode } from "react";
import { Clapperboard, PanelLeft, PanelLeftClose, Plus, Search, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** 左栏头：左栏收展 + 品牌「织影」+ 搜索/新建图标插槽。 */
export function LeftRailHeader({
  onToggleCollapse,
  onSearchProjects,
  onCreateProject,
  className,
}: {
  onToggleCollapse?: MouseEventHandler<HTMLButtonElement>;
  onSearchProjects?: () => void;
  onCreateProject?: () => void;
  className?: string;
}) {
  return (
    <div className={cn("flex h-11 shrink-0 items-center justify-between gap-1 px-panel", className)}>
      <div className="flex min-w-0 items-center gap-1.5">
        {onToggleCollapse ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-foreground size-7 shrink-0"
                aria-label="收起项目栏"
                onClick={onToggleCollapse}
              >
                <PanelLeftClose className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>收起项目栏</TooltipContent>
          </Tooltip>
        ) : null}
        <Clapperboard className="text-primary size-4 shrink-0" aria-hidden="true" />
        <span className="text-ui truncate font-semibold tracking-tight">织影</span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground size-7"
              aria-label="搜索项目"
              onClick={onSearchProjects}
            >
              <Search className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>搜索项目</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground size-7"
              aria-label="新建项目"
              onClick={onCreateProject}
            >
              <Plus className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>新建项目</TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}

/** 左栏底：设置图标 → Popover（模式/连接信息 + 认证入口插槽）。 */
export function LeftRailSettings({
  modeLabel,
  settingsContent,
  collapsed = false,
  className,
}: {
  modeLabel?: string;
  settingsContent?: ReactNode;
  collapsed?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex h-11 shrink-0 items-center", collapsed ? "justify-center px-0" : "px-panel", className)}>
      <Popover>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-foreground size-7"
                aria-label="偏好设置"
              >
                <Settings className="size-4" />
              </Button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent>偏好设置</TooltipContent>
        </Tooltip>
        <PopoverContent align="start" side="top" className="w-80 space-y-3 p-panel">
          {modeLabel ? (
            <p className="text-muted-foreground text-xs leading-relaxed">{modeLabel}</p>
          ) : null}
          {settingsContent}
        </PopoverContent>
      </Popover>
    </div>
  );
}

/** 左栏：栏头 + 内容 + 底栏设置；收起时展示 56px 图标窄栏。 */
export function LeftRailColumn({
  children,
  collapsed = false,
  onToggleCollapse,
  onExpandAndSearch,
  onSearchProjects,
  onCreateProject,
  modeLabel,
  settingsContent,
}: {
  children: ReactNode;
  collapsed?: boolean;
  onToggleCollapse?: MouseEventHandler<HTMLButtonElement>;
  onExpandAndSearch?: () => void;
  onSearchProjects?: () => void;
  onCreateProject?: () => void;
  modeLabel?: string;
  settingsContent?: ReactNode;
}) {
  if (collapsed) {
    return (
      <div className="flex h-full min-h-0 flex-col items-center overflow-hidden">
        <div className="flex h-11 w-full shrink-0 items-center pl-panel">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-foreground size-7"
                aria-label="展开项目栏"
                onClick={onToggleCollapse}
              >
                <PanelLeft className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">展开项目栏</TooltipContent>
          </Tooltip>
        </div>
        <div className="flex shrink-0 flex-col items-center gap-1 pb-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-foreground size-7"
                aria-label="搜索项目"
                onClick={onExpandAndSearch ?? onSearchProjects}
              >
                <Search className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">搜索项目</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-foreground size-7"
                aria-label="新建项目"
                onClick={onCreateProject}
              >
                <Plus className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">新建项目</TooltipContent>
          </Tooltip>
        </div>
        <div className="min-h-0 w-full flex-1 overflow-hidden">{children}</div>
        <LeftRailSettings collapsed modeLabel={modeLabel} settingsContent={settingsContent} />
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <LeftRailHeader onToggleCollapse={onToggleCollapse} onSearchProjects={onSearchProjects} onCreateProject={onCreateProject} />
      <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
      <LeftRailSettings modeLabel={modeLabel} settingsContent={settingsContent} />
    </div>
  );
}
