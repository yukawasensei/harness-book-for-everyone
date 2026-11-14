import { useState, type Ref } from "react";
import { ChevronDown } from "lucide-react";
import { motion } from "motion/react";
import { fast } from "@/lib/motion";
import type { DirectionSet } from "../../../../../src/contracts/directions.js";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

export type DirectionOption = DirectionSet["options"][number];

export function DirectionOptionItem({
  option,
  selected,
  readOnly,
  isChosen,
  tabIndex = 0,
  radioRef,
  onSelect,
  onNavigate,
}: {
  option: DirectionOption;
  selected: boolean;
  readOnly: boolean;
  isChosen: boolean;
  tabIndex?: number;
  radioRef?: Ref<HTMLDivElement>;
  onSelect?: () => void;
  onNavigate?: (delta: 1 | -1) => void;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  return (
    <div
      className={cn(
        "rounded-lg p-3 transition-colors duration-fast ease-fluid text-left",
        readOnly
          ? isChosen
            ? "bg-accent/40 ring-1 ring-primary/40"
            : "bg-muted/15 opacity-65 cursor-default"
          : selected
            ? "bg-accent/40 ring-1 ring-primary/50"
            : "bg-muted/30 hover:bg-muted/50",
      )}
    >
      <div
        ref={readOnly ? undefined : radioRef}
        role={readOnly ? undefined : "radio"}
        tabIndex={readOnly ? undefined : tabIndex}
        onClick={readOnly ? undefined : onSelect}
        onKeyDown={readOnly ? undefined : (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect?.();
          } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
            e.preventDefault();
            onNavigate?.(1);
          } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
            e.preventDefault();
            onNavigate?.(-1);
          }
        }}
        aria-checked={readOnly ? undefined : Boolean(selected)}
        className={cn(
          !readOnly && "cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-2xs font-semibold px-1.5 py-0.5 rounded bg-muted text-foreground/80 shrink-0">
              {option.option_id}
            </span>
            <span className="text-ui font-medium text-foreground truncate">
              {option.title}
            </span>
          </div>
          {selected || isChosen ? (
            <span className="inline-flex size-3.5 items-center justify-center rounded-full border border-primary text-primary shrink-0">
              <motion.span
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={fast}
                className="size-1.5 rounded-full bg-primary"
              />
            </span>
          ) : (
            <span
              className="inline-flex size-3.5 items-center justify-center rounded-full border border-border/80 shrink-0"
              aria-hidden="true"
            />
          )}
        </div>
        <p className="text-xs text-muted-foreground font-normal mt-1 leading-relaxed">
          {option.logline}
        </p>
      </div>

      <Collapsible open={detailsOpen} onOpenChange={setDetailsOpen} className="mt-2">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs transition-colors cursor-pointer select-none"
          >
            <span>{detailsOpen ? "收起详情" : "展开详情"}</span>
            <ChevronDown
              className={cn(
                "size-3.5 text-muted-foreground shrink-0 transition-transform duration-moderate ease-fluid",
                detailsOpen && "rotate-180",
              )}
            />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="mt-2 grid grid-cols-1 gap-y-1.5 text-xs">
            <div>
              <span className="text-muted-foreground font-medium">关键选择：</span>
              <span className="text-foreground">{option.protagonist_choice}</span>
            </div>
            <div>
              <span className="text-muted-foreground font-medium">结局：</span>
              <span className="text-foreground">{option.ending}</span>
            </div>
            <div>
              <span className="text-muted-foreground font-medium">简报适配：</span>
              <span className="text-foreground">{option.brief_fit}</span>
            </div>
            <div>
              <span className="text-muted-foreground font-medium">风险：</span>
              <span className="text-foreground">{option.risk}</span>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
