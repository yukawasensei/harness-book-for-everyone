import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Menu, PanelLeft, PanelLeftClose, PanelRight, PanelRightClose } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup, usePanelRef } from "@/components/ui/resizable";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { ShellLayoutContext, useMediaQuery, type ShellLayoutApi } from "./shell-layout";

function PanelToggle({
  collapsed, expandLabel, collapseLabel, onToggle, ExpandIcon, CollapseIcon,
}: {
  collapsed: boolean; expandLabel: string; collapseLabel: string;
  onToggle: () => void; ExpandIcon: typeof PanelLeft; CollapseIcon: typeof PanelLeftClose;
}) {
  const Icon = collapsed ? ExpandIcon : CollapseIcon;
  return (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      className="size-7"
      aria-label={collapsed ? expandLabel : collapseLabel}
      onClick={onToggle}
    >
      <Icon className="size-3.5" />
    </Button>
  );
}

export function AppShell({
  header, left, center, right, hasProject = true, className,
  artifactsOpen: controlledArtifactsOpen, onArtifactsOpenChange,
}: {
  header?: ReactNode; left: ReactNode; center: ReactNode; right: ReactNode;
  hasProject?: boolean; className?: string; artifactsOpen?: boolean;
  onArtifactsOpenChange?: (open: boolean) => void;
}) {
  const leftRef = usePanelRef();
  const rightRef = usePanelRef();
  const rightContentRef = useRef<HTMLElement>(null);
  const desktop = useMediaQuery("(min-width: 64rem)");
  const isWide = useMediaQuery("(min-width: 80rem)");
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [uncontrolledArtifactsOpen, setUncontrolledArtifactsOpen] = useState(false);
  const [leftCollapsed, setLeftCollapsed] = useState(() => typeof window !== "undefined" && !window.matchMedia("(min-width: 80rem)").matches);
  const [rightCollapsed, setRightCollapsed] = useState(false);

  const isArtifactsOpen = controlledArtifactsOpen !== undefined ? controlledArtifactsOpen : uncontrolledArtifactsOpen;
  const setArtifactsOpen = (open: boolean) => {
    setUncontrolledArtifactsOpen(open);
    onArtifactsOpenChange?.(open);
  };

  useEffect(() => {
    if (!hasProject || !desktop || !isArtifactsOpen) return;
    rightRef.current?.expand();
    rightContentRef.current?.focus({ preventScroll: true });
    setUncontrolledArtifactsOpen(false);
    onArtifactsOpenChange?.(false);
  }, [hasProject, desktop, isArtifactsOpen, rightRef, onArtifactsOpenChange]);

  useEffect(() => {
    if (!hasProject) {
      setRightCollapsed(false);
      setUncontrolledArtifactsOpen(false);
      onArtifactsOpenChange?.(false);
    }
  }, [hasProject, onArtifactsOpenChange]);

  function toggleLeft() {
    const panel = leftRef.current;
    if (!panel) return;
    if (panel.isCollapsed()) {
      panel.expand();
      if (panel.getSize().inPixels < 180) panel.resize(200);
    } else {
      panel.collapse();
    }
  }

  function toggleRight() {
    const panel = rightRef.current;
    if (!panel) return;
    if (panel.isCollapsed()) panel.expand();
    else panel.collapse();
  }

  const shellLayout = useMemo<ShellLayoutApi>(
    () => ({ sessionsCollapsed: leftCollapsed, collapseSessions: () => leftRef.current?.collapse() }),
    [leftCollapsed, leftRef],
  );

  return (
    <ShellLayoutContext.Provider value={shellLayout}>
    <div className={cn("bg-background flex h-dvh min-h-0 min-w-0 flex-col overflow-x-hidden", className)}>
      <div className="border-border flex h-11 shrink-0 items-center gap-2 border-b px-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">{header}</div>
        <div className="hidden shrink-0 items-center gap-0.5 lg:flex">
          <PanelToggle
            collapsed={leftCollapsed}
            expandLabel="展开项目栏"
            collapseLabel="收起项目栏"
            onToggle={toggleLeft}
            ExpandIcon={PanelLeft}
            CollapseIcon={PanelLeftClose}
          />
          {hasProject && (
            <PanelToggle
              collapsed={rightCollapsed}
              expandLabel="展开工作台"
              collapseLabel="收起工作台"
              onToggle={toggleRight}
              ExpandIcon={PanelRight}
              CollapseIcon={PanelRightClose}
            />
          )}
        </div>
      </div>

      <div className="border-border/80 flex items-center gap-2 border-b px-3 py-2 lg:hidden">
        <Button type="button" size="sm" variant="outline" onClick={() => setSessionsOpen(true)} className="h-8 gap-1.5 text-xs">
          <Menu className="size-3.5" /> 会话
        </Button>
        <div className="flex-1" />
        {hasProject && (
          <Button type="button" size="sm" variant="outline" onClick={() => setArtifactsOpen(true)} className="h-8 gap-1.5 text-xs">
            <PanelRight className="size-3.5" /> 产物
          </Button>
        )}
      </div>

      <div className="hidden min-h-0 min-w-0 flex-1 lg:flex">
        <ResizablePanelGroup
          key={hasProject ? "with-workbench" : "chat-only"}
          id="studio-shell"
          className="h-full w-full"
          orientation="horizontal"
        >
          <ResizablePanel
            id="sessions"
            panelRef={leftRef}
            collapsible
            collapsedSize={0}
            defaultSize={isWide ? 200 : 0}
            minSize={180}
            className="bg-sidebar text-sidebar-foreground"
            onResize={() => setLeftCollapsed(leftRef.current?.isCollapsed() ?? false)}
          >
            <aside className="h-full min-h-0 overflow-hidden" aria-label="会话列表">{left}</aside>
          </ResizablePanel>
          <ResizableHandle />
          <ResizablePanel id="chat" defaultSize={isWide ? 400 : 360} minSize={260} className="min-h-0 min-w-0">
            <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col overflow-hidden">
              {center}
            </main>
          </ResizablePanel>
          {hasProject && (
            <>
              <ResizableHandle />
              <ResizablePanel
                id="workbench"
                panelRef={rightRef}
                collapsible
                collapsedSize={0}
                defaultSize={isWide ? 840 : 664}
                minSize={500}
                className="bg-background"
                onResize={() => setRightCollapsed(rightRef.current?.isCollapsed() ?? false)}
              >
                <aside ref={rightContentRef} tabIndex={-1} className="h-full min-h-0 overflow-y-auto" aria-label="工作台">{right}</aside>
              </ResizablePanel>
            </>
          )}
        </ResizablePanelGroup>
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 overflow-x-hidden lg:hidden">
        <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col overflow-hidden">{center}</main>
      </div>

      <Sheet open={sessionsOpen} onOpenChange={setSessionsOpen}>
        <SheetContent side="left" className="bg-sidebar flex w-[min(20rem,90vw)] flex-col p-0">
          <SheetHeader className="border-b px-4 py-3"><SheetTitle className="text-sm">会话</SheetTitle></SheetHeader>
          <div className="min-h-0 flex-1 overflow-hidden">{left}</div>
        </SheetContent>
      </Sheet>
      {hasProject && (
        <Sheet open={isArtifactsOpen && !desktop} onOpenChange={setArtifactsOpen}>
          <SheetContent side="right" className="flex w-[min(28rem,95vw)] flex-col p-0">
            <SheetHeader className="border-b px-4 py-3"><SheetTitle className="text-sm">产物</SheetTitle></SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto">{right}</div>
          </SheetContent>
        </Sheet>
      )}
    </div>
    </ShellLayoutContext.Provider>
  );
}
