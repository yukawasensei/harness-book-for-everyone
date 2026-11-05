import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BriefSourceBadge } from "./BriefSourceBadge";
import type { BriefSource } from "../lib/source";
import { entersGeneration } from "../lib/source";

/** 字段行：标签 + 来源徽标 + 值区；建议字段弱化。 */
export function BriefFieldRow({
  label,
  source,
  action,
  children,
}: {
  label: string;
  source?: BriefSource;
  action?: ReactNode;
  children: ReactNode;
}) {
  const muted = source === "suggested";
  return (
    <div className={cn("space-y-1.5", muted && "opacity-70")}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-ui font-medium">{label}</span>
        <BriefSourceBadge source={source} />
        {action}
      </div>
      <div className={cn(!entersGeneration(source) && source ? "text-muted-foreground" : undefined)}>
        {children}
      </div>
    </div>
  );
}
