import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** 停靠在输入框上方的交互卡外壳（提问卡、交稿卡共用）。 */
export function ComposerDock({
  label,
  collapsedSummary,
  headerMeta,
  resetKey,
  busy = false,
  children,
  footer,
  className,
}: {
  label: string;
  collapsedSummary?: string;
  headerMeta?: ReactNode;
  resetKey?: string;
  busy?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const labelId = useId();
  const [collapsed, setCollapsed] = useState(false);
  const [prevKey, setPrevKey] = useState(resetKey);
  if (prevKey !== resetKey) {
    setPrevKey(resetKey);
    if (collapsed) setCollapsed(false);
  }

  return (
    <section
      role="region"
      aria-labelledby={labelId}
      aria-busy={busy || undefined}
      data-composer-dock=""
      data-collapsed={collapsed ? "true" : "false"}
      className={cn(
        "bg-surface-3 border-border shadow-card flex max-h-full min-h-0 flex-col overflow-hidden rounded-xl border",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setCollapsed(prev => !prev)}
        aria-expanded={!collapsed}
        className="hover:bg-accent/60 border-hairline flex w-full shrink-0 cursor-pointer items-center gap-2 border-b px-3.5 py-2 text-left transition-colors duration-fast"
      >
        <span id={labelId} className="text-xs font-medium text-foreground">
          {label}
        </span>
        {collapsed && collapsedSummary ? (
          <span className="text-muted-foreground min-w-0 flex-1 truncate text-xs">
            · {collapsedSummary}
          </span>
        ) : (
          <span className="flex-1" />
        )}
        {!collapsed && headerMeta ? (
          <span className="text-muted-foreground shrink-0 text-xs">{headerMeta}</span>
        ) : null}
        <ChevronDown
          aria-hidden
          className={cn(
            "text-muted-foreground size-3.5 shrink-0 transition-transform duration-moderate ease-fluid",
            collapsed && "-rotate-90",
          )}
        />
      </button>

      {!collapsed ? (
        <div className="flex min-h-0 flex-1 flex-col space-y-3 p-3.5">
          <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">{children}</div>
          {footer ? (
            <div className="border-hairline flex shrink-0 flex-wrap items-center justify-end gap-2 border-t pt-2.5">
              {footer}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
