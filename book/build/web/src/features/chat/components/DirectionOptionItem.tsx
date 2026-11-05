import { Check } from "lucide-react";
import type { DirectionSet } from "../../../../../src/contracts/directions.js";
import { cn } from "@/lib/utils";

export type DirectionOption = DirectionSet["options"][number];

export function DirectionOptionItem({
  option,
  selected,
  readOnly,
  isChosen,
  onSelect,
}: {
  option: DirectionOption;
  selected: boolean;
  readOnly: boolean;
  isChosen: boolean;
  onSelect?: () => void;
}) {
  return (
    <div
      role={readOnly ? "region" : "button"}
      tabIndex={readOnly ? undefined : 0}
      onClick={readOnly ? undefined : onSelect}
      onKeyDown={readOnly ? undefined : (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect?.();
        }
      }}
      aria-pressed={readOnly ? undefined : selected}
      className={cn(
        "rounded-lg border p-3.5 transition-colors duration-fast text-left",
        readOnly
          ? isChosen
            ? "border-primary/60 bg-accent/30 shadow-xs"
            : "border-border/40 bg-muted/15 opacity-65 cursor-default"
          : selected
            ? "border-primary bg-accent/40 shadow-xs ring-1 ring-primary/30 cursor-pointer"
            : "border-border/70 bg-card hover:bg-accent/25 hover:border-border cursor-pointer",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-xs font-semibold px-1.5 py-0.5 rounded bg-muted text-foreground shrink-0">
            {option.option_id}
          </span>
          <span className="text-sm font-semibold text-foreground truncate">
            {option.title}
          </span>
        </div>
        {(selected || isChosen) && (
          <span className="inline-flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground shrink-0">
            <Check className="size-2.5" />
          </span>
        )}
      </div>

      <p className="text-sm text-foreground/90 font-medium mt-1.5 leading-relaxed">
        {option.logline}
      </p>

      <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs border-t border-border/40 pt-2.5">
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
    </div>
  );
}
