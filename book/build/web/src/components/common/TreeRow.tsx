import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

const indent = ["pl-1.5", "pl-3.5", "pl-5.5", "pl-7.5", "pl-9.5", "pl-11.5"];
/** 只共享行外观；文件树与项目树各自保留交互和 ARIA 语义。行高约 30px（28–32px），字号 13px（text-ui）。 */
export function TreeRow({ asChild, active, focused, depth = 0, className, ...props }: ComponentProps<"div"> & {
  asChild?: boolean; active?: boolean; focused?: boolean; depth?: number;
}) {
  const Comp = asChild ? Slot : "div";
  return <Comp {...props} className={cn(
    "hover:bg-accent/50 flex min-h-[1.875rem] min-w-0 w-full max-w-full cursor-default items-center gap-1.5 rounded-md px-2 py-1 text-left text-ui transition-colors outline-none",
    active && "bg-accent text-foreground font-medium",
    focused && !active && "ring-ring ring-1",
    indent[Math.min(Math.max(depth, 0), indent.length - 1)], className,
  )} />;
}
