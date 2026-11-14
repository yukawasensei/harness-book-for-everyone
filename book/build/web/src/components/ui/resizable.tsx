import {
  Group,
  Panel,
  Separator,
  useGroupRef,
  usePanelRef,
  type GroupProps,
  type PanelProps,
  type SeparatorProps,
} from "react-resizable-panels";
import { cn } from "@/lib/utils";

function ResizablePanelGroup({ className, ...props }: GroupProps) {
  return (
    <Group
      data-slot="resizable-panel-group"
      className={cn("flex h-full w-full", className)}
      {...props}
    />
  );
}

function ResizablePanel({ className, ...props }: PanelProps) {
  return (
    <Panel
      data-slot="resizable-panel"
      className={cn("min-h-0 min-w-0", className)}
      {...props}
    />
  );
}

function ResizableHandle({
  withHandle = false,
  className,
  ...props
}: SeparatorProps & { withHandle?: boolean }) {
  return (
    <Separator
      data-slot="resizable-handle"
      className={cn(
        "bg-border hover:bg-ring! data-[separator=hover]:bg-ring! data-[separator=active]:bg-ring! active:bg-ring! focus-visible:bg-ring! relative z-sticky flex shrink-0 cursor-col-resize items-center justify-center transition-colors duration-fast ease-fluid",
        "h-full w-px",
        "data-[orientation=horizontal]:h-px data-[orientation=horizontal]:w-full data-[orientation=horizontal]:cursor-row-resize",
        "data-[orientation=vertical]:h-full data-[orientation=vertical]:w-px data-[orientation=vertical]:cursor-col-resize",
        "after:absolute after:inset-y-0 after:left-1/2 after:w-2 after:-translate-x-1/2 after:content-['']",
        "focus-visible:ring-ring focus-visible:ring-1 focus-visible:outline-none",
        "data-[orientation=horizontal]:after:left-0 data-[orientation=horizontal]:after:top-1/2 data-[orientation=horizontal]:after:h-2 data-[orientation=horizontal]:after:w-full data-[orientation=horizontal]:after:translate-x-0 data-[orientation=horizontal]:after:-translate-y-1/2",
        className,
      )}
      {...props}
    >
      {withHandle ? (
        <div
          className="bg-border group-hover:bg-ring group-focus:bg-ring z-10 flex h-4 w-3 items-center justify-center rounded-sm border border-border transition-colors duration-fast ease-fluid"
          aria-hidden
        />
      ) : null}
    </Separator>
  );
}

export {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
  useGroupRef,
  usePanelRef,
};
