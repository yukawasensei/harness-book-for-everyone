import type { ComponentProps, ReactNode, Ref, RefObject } from "react";
import { motion } from "motion/react";
import { useMotionPresets } from "@/hooks/use-motion-presets";
import { FolderTree } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { cn } from "@/lib/utils";
import type { useArtifactTreePanel } from "../hooks/use-artifact-tree-panel";
import { TREE_PANEL_MIN_WIDTH, WORKBENCH_CONTENT_MIN_WIDTH } from "../lib/tree-panel-storage";
import { ArtifactTree } from "./ArtifactTree";

type ArtifactTreePanelModel = Omit<ReturnType<typeof useArtifactTreePanel>, "overlayRef" | "toggleRef"> & {
  overlayRef?: RefObject<HTMLElement | null>;
  toggleRef?: RefObject<HTMLButtonElement | null>;
};

export function ArtifactTreeToggle({ open, onOpenChange, buttonRef }: {
  open: boolean;
  onOpenChange: (open: boolean, animate?: boolean) => void;
  buttonRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button ref={buttonRef} variant="ghost" size="sm" aria-label="文件树" aria-pressed={open}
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
  panel: ArtifactTreePanelModel;
  treeProps: ComponentProps<typeof ArtifactTree>;
  children: ReactNode;
}) {
  const { expandHeight } = useMotionPresets();
  const inline = panel.presentation === "inline";
  const tree = <ArtifactTree {...treeProps} />;
  return (
    <div ref={panel.contentRef} data-tree-presentation={panel.presentation} className="relative min-h-0 min-w-0 flex-1 overflow-hidden" aria-label="工作台内容">
      <ResizablePanelGroup orientation="horizontal" onLayoutChanged={panel.onLayoutChanged}
        onPointerDownCapture={panel.stopTransition} onKeyDownCapture={panel.stopTransition}>
        <ResizablePanel minSize={inline ? WORKBENCH_CONTENT_MIN_WIDTH : 0} defaultSize="100%" className="overflow-hidden">
          {children}
        </ResizablePanel>
        <ResizableHandle aria-label="调整文件树宽度" disabled={!inline || !panel.treeOpen}
          className={cn((!inline || !panel.treeOpen) && "hidden")} />
        <ResizablePanel panelRef={panel.treeRef} defaultSize={0} minSize={inline ? TREE_PANEL_MIN_WIDTH : 0}
          maxSize={inline ? "50%" : 0} collapsible collapsedSize={0}
          groupResizeBehavior="preserve-pixel-size" className="overflow-hidden bg-background">
          {inline && <aside aria-label="文件树展开面板" aria-hidden={!panel.treeOpen} inert={!panel.treeOpen}
            className={cn("h-full overflow-hidden", panel.treeOpen && "min-w-[200px]")}>{tree}</aside>}
        </ResizablePanel>
      </ResizablePanelGroup>
      {!inline && <motion.aside ref={panel.overlayRef} initial={false} animate={{ opacity: panel.treeOpen ? 1 : 0 }}
        transition={panel.animateTransitions ? (panel.treeOpen ? expandHeight.transition : expandHeight.exit.transition) : { type: false }} aria-label="文件树展开面板" aria-hidden={!panel.treeOpen} inert={!panel.treeOpen}
        className={cn("absolute inset-y-0 right-0 z-overlay overflow-hidden border-l border-border bg-background shadow-popover",
          !panel.treeOpen && "pointer-events-none")}
        style={{ width: `min(${panel.treeWidth}px, 100%)` }}>{tree}</motion.aside>}
    </div>
  );
}
