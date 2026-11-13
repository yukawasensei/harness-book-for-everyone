import type { ReactNode } from "react";
import { Clapperboard, Plus, Search, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** 左栏头：品牌「织影」+ 搜索/新建图标插槽。 */
export function LeftRailHeader({
  onSearchProjects,
  onCreateProject,
  className,
}: {
  onSearchProjects?: () => void;
  onCreateProject?: () => void;
  className?: string;
}) {
  return (
    <div className={cn("border-border/80 flex h-11 shrink-0 items-center justify-between border-b px-panel", className)}>
      <div className="flex min-w-0 items-center gap-2">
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
  className,
}: {
  modeLabel?: string;
  settingsContent?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("border-border/80 flex h-11 shrink-0 items-center border-t px-panel", className)}>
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

/** 左栏：栏头 + 内容 + 底栏设置。 */
export function LeftRailColumn({
  children,
  onSearchProjects,
  onCreateProject,
  modeLabel,
  settingsContent,
}: {
  children: ReactNode;
  onSearchProjects?: () => void;
  onCreateProject?: () => void;
  modeLabel?: string;
  settingsContent?: ReactNode;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <LeftRailHeader onSearchProjects={onSearchProjects} onCreateProject={onCreateProject} />
      <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
      <LeftRailSettings modeLabel={modeLabel} settingsContent={settingsContent} />
    </div>
  );
}
