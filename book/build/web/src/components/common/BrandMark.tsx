import { Clapperboard } from "lucide-react";
import { cn } from "@/lib/utils";

/** 文字型品牌标志：lucide 图标 + 织影 Reelloom。 */
export function BrandMark({ className, size = "md" }: { className?: string; size?: "sm" | "md" }) {
  const compact = size === "sm";
  return (
    <div className={cn("flex items-center", compact ? "gap-1.5" : "gap-2", className)}>
      <Clapperboard className={cn("text-primary shrink-0", compact ? "size-3.5" : "size-4")} aria-hidden="true" />
      <div className="flex flex-wrap items-baseline gap-2">
        <span className={cn("font-semibold tracking-tight", compact ? "text-sm" : "text-lg")}>织影</span>
        <span className={cn("text-muted-foreground font-medium tracking-wide", compact ? "text-xs" : "text-sm")}>
          Reelloom
        </span>
      </div>
    </div>
  );
}
