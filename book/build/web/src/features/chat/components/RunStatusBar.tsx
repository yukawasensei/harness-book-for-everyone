import type { Stage } from "../../../../../src/contracts/index.js";
import { stageNames } from "@/features/artifacts";
import { AgentOrb } from "@/components/common/AgentOrb";
import { cn } from "@/lib/utils";

export function RunStatusBar({
  stage,
  duration,
  className,
}: {
  stage?: Stage;
  duration?: string;
  onAbort?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const stageName = stage ? stageNames[stage] ?? stage : "内容";

  return (
    <div
      className={cn(
        "flex items-center gap-2.5 py-1 px-1 text-ui text-muted-foreground select-none",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <AgentOrb size="sm" aria-label={`正在编写${stageName}`} />
      <span className="text-ui font-medium text-foreground/85">正在编写{stageName}…</span>
      {duration && (
        <span className="text-2xs font-mono text-muted-foreground/70 tabular-nums">· {duration}</span>
      )}
    </div>
  );
}
