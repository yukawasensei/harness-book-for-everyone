import { PanelRight, PanelRightClose } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** 固定在桌面端窗口右上角的工作台收起/展开开关（右栏收起时仍可见）。 */
export function WorkbenchToggle({
  collapsed,
  onToggle,
}: {
  collapsed: boolean;
  onToggle: () => void;
}) {
  const label = collapsed ? "展开工作台" : "收起工作台";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-foreground absolute top-2 right-4 z-sticky size-7"
          aria-label={label}
          onClick={onToggle}
        >
          {collapsed ? <PanelRight className="size-4" /> : <PanelRightClose className="size-4" />}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
