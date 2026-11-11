import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

const indent = ["pl-1.5", "pl-3.5", "pl-5.5", "pl-7.5", "pl-9.5", "pl-11.5"];

/**
 * 树行外观原语：
 * 共享行外观与交互标记，文件树与会话树各自保留 ARIA 语义。
 * 行高严格保持在 28–32px（min-h-[1.875rem]），字号 13px（text-ui）。
 * 标记 data-follow-item 供 useFollowHighlight 识别并吸附悬停指示条。
 */
export function TreeRow({
  asChild,
  active,
  focused,
  depth = 0,
  className,
  ...props
}: ComponentProps<"div"> & {
  asChild?: boolean;
  active?: boolean;
  focused?: boolean;
  depth?: number;
}) {
  const Comp = asChild ? Slot : "div";
  return (
    <Comp
      {...props}
      data-follow-item="true"
      className={cn(
        "relative z-10 flex min-h-[1.875rem] min-w-0 w-full cursor-default items-center gap-1.5 overflow-hidden rounded-md px-2 py-1 text-left text-ui transition-colors outline-none",
        "focus-visible:ring-ring focus-visible:ring-1 focus-visible:outline-none",
        active && "bg-accent text-foreground font-medium",
        focused && !active && "ring-ring ring-1",
        indent[Math.min(Math.max(depth, 0), indent.length - 1)],
        className,
      )}
    />
  );
}
