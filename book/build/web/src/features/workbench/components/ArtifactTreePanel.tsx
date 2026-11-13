import type { ComponentProps, ReactNode } from "react";
import { motion } from "motion/react";
import { useMotionPresets } from "@/hooks/use-motion-presets";
import { FolderTree } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { cn } from "@/lib/utils";
import type { useArtifactTreePanel } from "../hooks/use-artifact-tree-panel";
import { TREE_PANEL_MIN_WIDTH } from "../lib/tree-panel-storage";
import { ArtifactTree } from "./ArtifactTree";

export function ArtifactTreeToggle({ open, onOpenChange }: {
  open: boolean; onOpenChange: (open: boolean, animate?: boolean) => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="sm" aria-label="文件树" aria-pressed={open}
          className={cn(
            "h-7 gap-1.5 px-2 text-xs text-secondary-foreground hover:text-foreground",
            open && "bg-paper text-foreground shadow-card ring-1 ring-border",
          )}
          onClick={event => onOpenChange(!open, event.detail !== 0)}>
          <FolderTree className="size-3.5" aria-hidden />
          <span>文件树</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>文件树</TooltipContent>
    </Tooltip>
  );
}

/** The draft remains mounted when the tree opens, closes, or changes presentation. */
export function ArtifactTreePanel({ panel, treeProps, children }: {
  panel: ReturnType<typeof useArtifactTreePanel>;
  treeProps: ComponentProps<typeof ArtifactTree>;
  children: ReactNode;
}) {
  const { expandHeight } = useMotionPresets();
  const inline = panel.presentation === "inline";
  const tree = <ArtifactTree {...treeProps} />;
  return (
    <div ref={panel.contentRef} className="relative min-h-0 min-w-0 flex-1 overflow-hidden" aria-label="工作台内容">
      <ResizablePanelGroup orientation="horizontal" onLayoutChanged={panel.onLayoutChanged}
        onPointerDownCapture={panel.stopTransition} onKeyDownCapture={panel.stopTransition}>
        <ResizablePanel minSize={inline ? 360 : 0} defaultSize="100%" className="overflow-hidden">
          {children}
        </ResizablePanel>
        <ResizableHandle aria-label="调整文件树宽度" disabled={!inline || !panel.treeOpen}
          className={cn((!inline || !panel.treeOpen) && "hidden")} />
        <ResizablePanel panelRef={panel.treeRef} defaultSize={0} minSize={inline ? TREE_PANEL_MIN_WIDTH : 0}
          maxSize={inline ? "50%" : 0} collapsible collapsedSize={0}
          groupResizeBehavior="preserve-pixel-size" className="overflow-hidden bg-background">
          {inline && <aside aria-label="文件树展开面板" aria-hidden={!panel.treeOpen} inert={!panel.treeOpen}
            className="h-full min-w-[200px] overflow-hidden">{tree}</aside>}
        </ResizablePanel>
      </ResizablePanelGroup>
      {!inline && <motion.aside initial={false} animate={{ opacity: panel.treeOpen ? 1 : 0 }}
        transition={panel.animateTransitions ? (panel.treeOpen ? expandHeight.transition : expandHeight.exit.transition) : { type: false }} aria-label="文件树展开面板" aria-hidden={!panel.treeOpen} inert={!panel.treeOpen}
        className={cn("absolute inset-y-0 right-0 z-sticky overflow-hidden border-l border-border bg-background",
          !panel.treeOpen && "pointer-events-none")}
        style={{ width: `min(${panel.treeWidth}px, 100%)` }}>{tree}</motion.aside>}
    </div>
  );
}
