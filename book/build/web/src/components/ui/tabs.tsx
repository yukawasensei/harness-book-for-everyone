import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { computeHighlightBounds, type HighlightBounds } from "@/hooks/use-follow-highlight";
import { cn } from "@/lib/utils";

function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col gap-2", className)} {...props} />;
}

function TabsList({ className, children, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  const listRef = React.useRef<HTMLDivElement | null>(null);
  const [activeRect, setActiveRect] = React.useState<HighlightBounds | null>(null);
  const [hoverRect, setHoverRect] = React.useState<HighlightBounds | null>(null);
  const [isHovered, setIsHovered] = React.useState(false);

  const measureActive = React.useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const activeEl = list.querySelector<HTMLElement>(
      '[data-slot="tabs-trigger"][data-state="active"], [data-slot="closable-tabs-trigger"][data-state="active"]',
    );
    if (!activeEl) { setActiveRect(null); return; }
    setActiveRect(computeHighlightBounds(activeEl.getBoundingClientRect(), list.getBoundingClientRect(), list.scrollTop, list.scrollLeft));
  }, []);

  React.useEffect(() => {
    measureActive();
    const list = listRef.current;
    if (!list || typeof MutationObserver === "undefined") return;
    const mo = new MutationObserver(measureActive);
    mo.observe(list, { attributes: true, attributeFilter: ["data-state"], childList: true, subtree: true });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measureActive) : null;
    ro?.observe(list);
    const onScroll = () => measureActive();
    list.addEventListener("scroll", onScroll, { passive: true });
    return () => { mo.disconnect(); ro?.disconnect(); list.removeEventListener("scroll", onScroll); };
  }, [measureActive]);

  const onPointerMove = (e: React.PointerEvent) => {
    const list = listRef.current;
    if (!list) return;
    const trigger = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-slot="tabs-trigger"], [data-slot="closable-tabs-trigger"]');
    if (!trigger || !list.contains(trigger) || trigger.getAttribute("data-state") === "active") {
      setIsHovered(false);
      return;
    }
    setHoverRect(computeHighlightBounds(trigger.getBoundingClientRect(), list.getBoundingClientRect(), list.scrollTop, list.scrollLeft));
    setIsHovered(true);
  };

  // 定位通过 CSS 变量传导，避免手写 inline style
  const activeStyle = {
    "--tab-active-x": `${activeRect?.left ?? 0}px`,
    "--tab-active-y": `${activeRect?.top ?? 0}px`,
    "--tab-active-w": `${activeRect?.width ?? 0}px`,
    "--tab-active-h": `${activeRect?.height ?? 0}px`,
  } as React.CSSProperties;

  const hoverStyle = {
    "--tab-hover-x": `${hoverRect?.left ?? 0}px`,
    "--tab-hover-y": `${hoverRect?.top ?? 0}px`,
    "--tab-hover-w": `${hoverRect?.width ?? 0}px`,
    "--tab-hover-h": `${hoverRect?.height ?? 0}px`,
  } as React.CSSProperties;

  return (
    <TabsPrimitive.List
      ref={listRef}
      data-slot="tabs-list"
      onPointerMove={onPointerMove}
      onPointerLeave={() => setIsHovered(false)}
      className={cn("relative bg-muted text-muted-foreground inline-flex h-9 w-fit items-center justify-center rounded-lg p-1", className)}
      {...props}
    >
      <span
        aria-hidden="true"
        tabIndex={-1}
        className={cn(
          "pointer-events-none absolute top-0 left-0 z-0 rounded-md bg-background shadow-xs",
          "w-[var(--tab-active-w,0px)] h-[var(--tab-active-h,0px)]",
          "translate-x-[var(--tab-active-x,0px)] translate-y-[var(--tab-active-y,0px)]",
          "transition-[translate,width,height] duration-moderate ease-out-fluid",
          activeRect ? "opacity-100" : "opacity-0",
        )}
        style={activeStyle}
      />
      <span
        aria-hidden="true"
        tabIndex={-1}
        className={cn(
          "pointer-events-none absolute top-0 left-0 z-0 rounded-md bg-accent/60",
          "w-[var(--tab-hover-w,0px)] h-[var(--tab-hover-h,0px)]",
          "translate-x-[var(--tab-hover-x,0px)] translate-y-[var(--tab-hover-y,0px)]",
          "transition-[translate,width,height,opacity] ease-out-fluid",
          isHovered ? "duration-fast opacity-100" : "duration-fast-exit opacity-0",
        )}
        style={hoverStyle}
      />
      {children}
    </TabsPrimitive.List>
  );
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "relative z-10 ring-offset-background focus-visible:ring-ring data-[state=active]:text-foreground inline-flex items-center justify-center rounded-md px-3 py-1 text-ui font-medium whitespace-nowrap transition-colors duration-fast focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

/** 可关闭标签触发器：Radix Trigger + ghost/icon 关闭钮（asChild 避免嵌套 button）。 */
function ClosableTabsTrigger({
  className,
  children,
  closable = false,
  onClose,
  closeLabel = "关闭",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger> & {
  closable?: boolean;
  onClose?: () => void;
  closeLabel?: string;
}) {
  return (
    <TabsPrimitive.Trigger
      data-slot="closable-tabs-trigger"
      className={cn(
        "group relative z-10 ring-offset-background focus-visible:ring-ring data-[state=active]:text-foreground inline-flex h-7 max-w-[12rem] shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-ui font-medium whitespace-nowrap transition-colors duration-fast focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
        "data-[state=inactive]:text-muted-foreground",
        className,
      )}
      {...props}
    >
      <span className="flex min-w-0 flex-1 items-center gap-1.5 text-left">{children}</span>
      {closable ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-5 shrink-0 rounded-sm p-0 opacity-60 hover:opacity-100 hover:bg-accent/80 focus-visible:opacity-100 focus-visible:ring-1 focus-visible:ring-ring transition-opacity duration-fast ease-fluid"
          asChild
        >
          <span
            role="button"
            tabIndex={-1}
            aria-label={closeLabel}
            onPointerDown={event => { event.preventDefault(); event.stopPropagation(); }}
            onClick={event => { event.preventDefault(); event.stopPropagation(); onClose?.(); }}
          >
            <X className="size-3" />
          </span>
        </Button>
      ) : null}
    </TabsPrimitive.Trigger>
  );
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("ring-offset-background focus-visible:ring-ring mt-2 focus-visible:ring-2 focus-visible:outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, ClosableTabsTrigger, TabsContent };
