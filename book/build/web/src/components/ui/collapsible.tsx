import * as React from "react";
import * as CollapsiblePrimitive from "@radix-ui/react-collapsible";
import { cn } from "@/lib/utils";

type CollapsibleMountContextValue = {
  open: boolean;
  hasOpened: boolean;
};

const CollapsibleMountContext = React.createContext<CollapsibleMountContextValue | null>(null);

/** 是否应挂载折叠子内容：曾展开过，或当前为展开。 */
export function shouldMountCollapsibleChildren(open: boolean, hasOpened: boolean): boolean {
  return open || hasOpened;
}

function Collapsible({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.Root>) {
  const controlled = openProp !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
  const open = controlled ? !!openProp : uncontrolledOpen;
  const [hasOpened, setHasOpened] = React.useState(open);
  if (open && !hasOpened) {
    setHasOpened(true);
  }

  return (
    <CollapsibleMountContext.Provider value={{ open, hasOpened }}>
      <CollapsiblePrimitive.Root
        data-slot="collapsible"
        open={open}
        onOpenChange={(next) => {
          if (!controlled) setUncontrolledOpen(next);
          onOpenChange?.(next);
        }}
        {...props}
      />
    </CollapsibleMountContext.Provider>
  );
}

function CollapsibleTrigger({ ...props }: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleTrigger>) {
  return <CollapsiblePrimitive.CollapsibleTrigger data-slot="collapsible-trigger" {...props} />;
}

/**
 * 折叠内容原语：
 * - Content 只做 forceMount 容器（不带 transition）；Radix 测高时会把 Content 上的
 *   transitionDuration 临时设为 0s，直接写在该节点上的 grid 过渡会被取消
 * - grid-rows / visibility 过渡在内层 panel，由 Content 的 data-state 经选择器驱动
 * - 首次展开前不挂载子内容；展开过一次后 forceMount，以支持收起过渡
 * - 关闭态：inert + aria-hidden
 */
function CollapsibleContent({
  className,
  children,
  forceMount: forceMountProp,
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleContent>) {
  const ctx = React.useContext(CollapsibleMountContext);
  const open = ctx?.open ?? false;
  const hasOpened = ctx?.hasOpened ?? false;
  const keepMounted = hasOpened || forceMountProp === true;
  const mountChildren = shouldMountCollapsibleChildren(open, keepMounted);
  const closedA11y = mountChildren && !open;

  return (
    <CollapsiblePrimitive.CollapsibleContent
      data-slot="collapsible-content"
      className="group/collapsible"
      forceMount={keepMounted ? true : undefined}
      inert={closedA11y ? true : undefined}
      aria-hidden={closedA11y ? true : undefined}
      {...props}
    >
      {mountChildren ? (
        <div data-slot="collapsible-content-panel">
          <div className={cn("min-h-0 overflow-hidden", className)}>{children}</div>
        </div>
      ) : null}
    </CollapsiblePrimitive.CollapsibleContent>
  );
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent };
