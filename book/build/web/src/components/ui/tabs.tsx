import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col gap-2", className)} {...props} />;
}

function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "bg-muted text-muted-foreground inline-flex h-9 w-fit items-center justify-center rounded-lg p-1",
        className,
      )}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "ring-offset-background focus-visible:ring-ring data-[state=active]:bg-background data-[state=active]:text-foreground inline-flex items-center justify-center rounded-md px-3 py-1 text-sm font-medium whitespace-nowrap transition-all focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 data-[state=active]:shadow-sm",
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
        "group ring-offset-background focus-visible:ring-ring data-[state=active]:bg-background data-[state=active]:text-foreground inline-flex h-7 max-w-[12rem] shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-ui font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 data-[state=active]:shadow-xs",
        "data-[state=inactive]:text-muted-foreground data-[state=inactive]:hover:bg-accent/60 data-[state=inactive]:hover:text-foreground",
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
          className="size-5 shrink-0 rounded-sm p-0 opacity-70 hover:bg-accent hover:text-foreground group-hover:opacity-100"
          asChild
        >
          <span
            role="button"
            tabIndex={-1}
            aria-label={closeLabel}
            onPointerDown={event => {
              event.preventDefault();
              event.stopPropagation();
            }}
            onClick={event => {
              event.preventDefault();
              event.stopPropagation();
              onClose?.();
            }}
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
      className={cn(
        "ring-offset-background focus-visible:ring-ring mt-2 focus-visible:ring-2 focus-visible:outline-none",
        className,
      )}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, ClosableTabsTrigger, TabsContent };
