import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup, usePanelRef } from "@/components/ui/resizable";
import { usePanelMotion } from "@/features/workbench";
import { cn } from "@/lib/utils";
import { CenterRailColumn } from "./CenterRail";
import { LeftRailColumn } from "./LeftRail";
import { buildShellLayoutApi } from "./shell-panel-api";
import {
  LEFT_RAIL_DEFAULT_WIDTH,
  ShellLayoutContext,
  readLeftCollapsedPreference,
  useMediaQuery,
  writeLeftCollapsedPreference,
} from "./shell-layout";
import { ShellSheets } from "./ShellSheets";

export function AppShell({
  left, center, right, hasProject = true, className, artifactsOpen: controlledArtifactsOpen, onArtifactsOpenChange,
  projectTitle, modeLabel, settingsContent, connectionWarning, onSearchProjects, onCreateProject, header: _header,
}: {
  left: ReactNode; center: ReactNode; right: ReactNode; hasProject?: boolean; className?: string;
  artifactsOpen?: boolean; onArtifactsOpenChange?: (open: boolean) => void;
  /** 中栏头项目名（全界面唯一出现处）。 */
  projectTitle?: string;
  /** 设置 Popover 内模式/连接说明。 */
  modeLabel?: string;
  /** 设置 Popover 内认证等入口（如 TokenGate）。 */
  settingsContent?: ReactNode;
  /** 仅断连时显示；勿传「实时事件已连接」。 */
  connectionWarning?: string | null;
  /** 左栏头「搜索项目」回调；行为由左栏/调用方提供。 */
  onSearchProjects?: () => void;
  /** 左栏头「新建项目」回调；行为由左栏/调用方提供。 */
  onCreateProject?: () => void;
  header?: ReactNode;
}) {
  const panelsContainerRef = useRef<HTMLDivElement>(null);
  const { prepare: prepareLeftMotion, stop: stopPanelMotion } = usePanelMotion(panelsContainerRef);
  const leftRef = usePanelRef();
  const rightRef = usePanelRef();
  const rightContentRef = useRef<HTMLElement>(null);
  const desktop = useMediaQuery("(min-width: 64rem)");
  const isWide = useMediaQuery("(min-width: 80rem)");
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [uncontrolledArtifactsOpen, setUncontrolledArtifactsOpen] = useState(false);
  const [leftCollapsed, setLeftCollapsed] = useState(() => (hasProject ? readLeftCollapsedPreference() : !isWide));
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const userLeftCollapsedRef = useRef(leftCollapsed);
  const draggingLeftRef = useRef(false);

  function commitLeftCollapsed(collapsed: boolean, persist = true) {
    userLeftCollapsedRef.current = collapsed;
    setLeftCollapsed(collapsed);
    if (persist && hasProject) writeLeftCollapsedPreference(collapsed);
  }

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
      commitLeftCollapsed(!isWide, false);
    } else {
      const pref = readLeftCollapsedPreference();
      commitLeftCollapsed(pref, false);
      const panel = leftRef.current;
      if (panel) {
        if (pref) panel.collapse();
        else {
          panel.expand();
          panel.resize(LEFT_RAIL_DEFAULT_WIDTH);
        }
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅在项目切换时同步左栏偏好
  }, [hasProject, onArtifactsOpenChange]);

  useEffect(() => {
    const el = panelsContainerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (userLeftCollapsedRef.current && leftRef.current && !leftRef.current.isCollapsed()) {
        leftRef.current.collapse();
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [leftRef]);

  function toggleLeft(event: MouseEvent<HTMLButtonElement>) {
    const panel = leftRef.current;
    if (!panel) return;
    const expanding = panel.isCollapsed();
    prepareLeftMotion(!expanding, event.detail !== 0);
    commitLeftCollapsed(!expanding);
    if (expanding) {
      panel.expand();
      panel.resize(LEFT_RAIL_DEFAULT_WIDTH);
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

  const shellLayout = useMemo(
    () => buildShellLayoutApi(leftRef, rightRef, leftCollapsed, rightCollapsed, closing => {
      prepareLeftMotion(closing);
      commitLeftCollapsed(closing);
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- commitLeftCollapsed 读取 ref 与稳定 setter
    [leftCollapsed, rightCollapsed, leftRef, rightRef, prepareLeftMotion],
  );

  function handleExpandAndSearch() {
    const panel = leftRef.current;
    if (panel?.isCollapsed()) {
      prepareLeftMotion(false, false);
      commitLeftCollapsed(false);
      panel.expand();
      panel.resize(LEFT_RAIL_DEFAULT_WIDTH);
    }
    onSearchProjects?.();
  }

  const renderLeftColumn = (collapsed: boolean) => (
    <LeftRailColumn collapsed={collapsed} onToggleCollapse={collapsed ? toggleLeft : undefined}
      onExpandAndSearch={collapsed ? handleExpandAndSearch : undefined} onSearchProjects={onSearchProjects}
      onCreateProject={onCreateProject} modeLabel={modeLabel} settingsContent={settingsContent}>
      {left}
    </LeftRailColumn>
  );

  const centerColumn = (
    <CenterRailColumn projectTitle={projectTitle} leftCollapsed={leftCollapsed} onToggleLeft={toggleLeft}
      rightCollapsed={rightCollapsed} onToggleRight={toggleRight} hasProject={hasProject}
      connectionWarning={connectionWarning} onOpenSessions={() => setSessionsOpen(true)}
      onOpenArtifacts={() => setArtifactsOpen(true)}>{center}</CenterRailColumn>
  );

  return (
    <ShellLayoutContext.Provider value={shellLayout}>
      <div className={cn("bg-background flex h-dvh min-h-0 min-w-0 flex-col overflow-x-hidden", className)}>
        <div ref={panelsContainerRef} onPointerDownCapture={stopPanelMotion} onKeyDownCapture={stopPanelMotion}
          className="hidden min-h-0 min-w-0 flex-1 lg:flex">
          <ResizablePanelGroup key={hasProject ? "with-workbench" : "chat-only"} id="studio-shell"
            className="h-full w-full" orientation="horizontal">
            <ResizablePanel id="sessions" panelRef={leftRef} collapsible collapsedSize={56}
              defaultSize={(hasProject ? readLeftCollapsedPreference() : leftCollapsed) ? 56 : LEFT_RAIL_DEFAULT_WIDTH}
              minSize={180} className="bg-sidebar text-sidebar-foreground"
              onResize={() => {
                const panel = leftRef.current;
                if (!panel) return;
                const actualCollapsed = panel.isCollapsed();
                if (draggingLeftRef.current) {
                  commitLeftCollapsed(actualCollapsed);
                } else if (userLeftCollapsedRef.current && !actualCollapsed) {
                  panel.collapse();
                } else {
                  setLeftCollapsed(actualCollapsed);
                }
              }}>
              <aside className="h-full min-h-0 overflow-hidden" aria-label="会话列表">
                {renderLeftColumn(leftCollapsed)}
              </aside>
            </ResizablePanel>
            <ResizableHandle className="bg-transparent" onPointerDown={() => {
              draggingLeftRef.current = true;
              window.addEventListener("pointerup", () => { draggingLeftRef.current = false; }, { once: true });
            }} />
            <ResizablePanel id="chat" defaultSize={hasProject ? 420 : undefined} minSize={400}
              maxSize={hasProject ? 460 : undefined} className="bg-chat min-h-0 min-w-0">
              <main className="flex h-full min-h-0 w-full flex-col overflow-hidden">{centerColumn}</main>
            </ResizablePanel>
            {hasProject && (
              <>
                <ResizableHandle className="bg-transparent" />
                <ResizablePanel id="workbench" panelRef={rightRef} collapsible collapsedSize={0}
                  defaultSize="100%" minSize={500} className="bg-desk"
                  onResize={() => setRightCollapsed(rightRef.current?.isCollapsed() ?? false)}>
                  <aside ref={rightContentRef} tabIndex={-1} className="h-full min-h-0 overflow-y-auto" aria-label="工作台">
                    {right}
                  </aside>
                </ResizablePanel>
              </>
            )}
          </ResizablePanelGroup>
        </div>
        <div className="bg-chat flex min-h-0 min-w-0 flex-1 overflow-x-hidden lg:hidden">
          <main className="flex h-full min-h-0 w-full flex-col overflow-hidden">{centerColumn}</main>
        </div>
        <ShellSheets sessionsOpen={sessionsOpen} onSessionsOpenChange={setSessionsOpen}
          sessionsContent={renderLeftColumn(false)} hasProject={hasProject}
          artifactsOpen={isArtifactsOpen && !desktop} onArtifactsOpenChange={setArtifactsOpen}
          artifactsContent={right} />
      </div>
    </ShellLayoutContext.Provider>
  );
}
