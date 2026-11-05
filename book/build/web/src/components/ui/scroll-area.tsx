import * as React from "react";
import * as ScrollAreaPrimitive from "@radix-ui/react-scroll-area";
import { cn } from "@/lib/utils";

type ScrollOrientation = "vertical" | "horizontal" | "both";

function ScrollArea({
  className,
  children,
  orientation = "vertical",
  type = "scroll",
  scrollHideDelay = 600,
  ...props
}: React.ComponentProps<typeof ScrollAreaPrimitive.Root> & {
  /** 默认只纵向；`horizontal` / `both` 保留 Radix 内容撑宽以支持横向滚动。 */
  orientation?: ScrollOrientation;
}) {
  const vertical = orientation === "vertical" || orientation === "both";
  const horizontal = orientation === "horizontal" || orientation === "both";
  // Radix Viewport 子层默认 display:table;min-width:100%，会让 truncate/min-w-0 失效。
  const constrainWidth = orientation === "vertical";
  return (
    <ScrollAreaPrimitive.Root
      data-slot="scroll-area"
      type={type}
      scrollHideDelay={scrollHideDelay}
      className={cn("relative overflow-hidden", className)}
      {...props}
    >
      <ScrollAreaPrimitive.Viewport
        className={cn("size-full rounded-[inherit]", constrainWidth && "[&>div]:!block [&>div]:!min-w-0")}
      >
        {children}
      </ScrollAreaPrimitive.Viewport>
      {vertical && <ScrollBar orientation="vertical" />}
      {horizontal && <ScrollBar orientation="horizontal" />}
      <ScrollAreaPrimitive.Corner />
    </ScrollAreaPrimitive.Root>
  );
}

function ScrollBar({
  className,
  orientation = "vertical",
  forceMount = true,
  ...props
}: React.ComponentProps<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>) {
  return (
    <ScrollAreaPrimitive.ScrollAreaScrollbar
      data-slot="scroll-bar"
      orientation={orientation}
      forceMount={forceMount}
      className={cn(
        "group/scrollbar flex touch-none select-none transition-opacity duration-moderate data-[state=hidden]:duration-moderate-exit ease-fluid",
        "pointer-events-none data-[state=visible]:pointer-events-auto data-[state=visible]:opacity-100 data-[state=hidden]:opacity-0",
        orientation === "vertical" &&
          "h-full w-2.5 justify-center p-0.5 [--radix-scroll-area-thumb-width:4px] group-hover/scrollbar:[--radix-scroll-area-thumb-width:6px]",
        orientation === "horizontal" &&
          "h-2.5 flex-col items-center p-0.5 [--radix-scroll-area-thumb-height:4px] group-hover/scrollbar:[--radix-scroll-area-thumb-height:6px]",
        className,
      )}
      {...props}
    >
      <ScrollAreaPrimitive.ScrollAreaThumb
        className={cn(
          "bg-border hover:bg-muted-foreground/60 active:bg-muted-foreground relative rounded-full shrink-0 transition-all duration-moderate ease-fluid",
          orientation === "vertical" && "!w-1 group-hover/scrollbar:!w-1.5 active:!w-1.5",
          orientation === "horizontal" && "!h-1 group-hover/scrollbar:!h-1.5 active:!h-1.5",
        )}
      />
    </ScrollAreaPrimitive.ScrollAreaScrollbar>
  );
}

export { ScrollArea, ScrollBar };
