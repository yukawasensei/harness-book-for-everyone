import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup, useGroupRef, usePanelRef } from "@/components/ui/resizable";
import { cn } from "@/lib/utils";
import { CenterRailColumn } from "./CenterRail";
import { LeftRailColumn } from "./LeftRail";
import { usePanelMotion } from "./shell-panel-motion";
import { buildShellLayoutApi } from "./shell-panel-api";
import {
  type AppShellProps, CHAT_RAIL_MIN_WIDTH, LEFT_RAIL_COLLAPSED_WIDTH,
  LEFT_RAIL_DEFAULT_WIDTH, LEFT_RAIL_MAX_WIDTH, ShellLayoutContext, WORKBENCH_MIN_WIDTH,
  clampChatRestoreWidth, computeWorkbenchToggleLayout, createWorkbenchToggleHandler, readChatWidth,
  readLeftCollapsedPreference, readViewportNetWidth, schedulePointerUpChatClamp,
  syncChatWidthOnResize, useMediaQuery, writeLeftCollapsedPreference,
} from "./shell-layout";
import { ShellSheets } from "./ShellSheets";
import { WorkbenchToggle } from "./WorkbenchToggle";

export function AppShell({
  left, center, right, hasProject = true, className, artifactsOpen: controlledArtifactsOpen, onArtifactsOpenChange,
  projectTitle, modeLabel, settingsContent, connectionWarning, onSearchProjects, onCreateProject, header: _header,
}: AppShellProps) {
  const panelsContainerRef = useRef<HTMLDivElement>(null);
  const { prepare: prepareLeftMotion, stop: stopPanelMotion } = usePanelMotion(panelsContainerRef);
  const groupRef = useGroupRef();
  const leftRef = usePanelRef();
  const chatRef = usePanelRef();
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
  const draggingChatRef = useRef(false);
  const stableLeftWidthRef = useRef(LEFT_RAIL_DEFAULT_WIDTH);
  const stableChatWidthRef = useRef(readChatWidth());
  const rightCollapsedRef = useRef(rightCollapsed);

  function commitLeftCollapsed(collapsed: boolean, persist = true) {
    userLeftCollapsedRef.current = collapsed; setLeftCollapsed(collapsed);
    if (persist && hasProject) writeLeftCollapsedPreference(collapsed);
  }
  const commitRightCollapsed = (collapsed: boolean) => { rightCollapsedRef.current = collapsed; setRightCollapsed(collapsed); };

  const isArtifactsOpen = controlledArtifactsOpen ?? uncontrolledArtifactsOpen;
  const setArtifactsOpen = (open: boolean) => { setUncontrolledArtifactsOpen(open); onArtifactsOpenChange?.(open); };

  useEffect(() => {
    if (!hasProject || !desktop || !isArtifactsOpen) return;
    if (rightRef.current?.isCollapsed()) toggleRight();
    rightContentRef.current?.focus({ preventScroll: true });
    setUncontrolledArtifactsOpen(false); onArtifactsOpenChange?.(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅在打开工作台抽屉时展开右栏
  }, [hasProject, desktop, isArtifactsOpen, rightRef, onArtifactsOpenChange]);

  useEffect(() => {
    if (!hasProject) {
      commitRightCollapsed(false); setUncontrolledArtifactsOpen(false);
      onArtifactsOpenChange?.(false); commitLeftCollapsed(!isWide, false);
      return;
    }
    const pref = readLeftCollapsedPreference();
    commitLeftCollapsed(pref, false);
    const panel = leftRef.current;
    if (panel) {
      if (pref) panel.collapse();
      else { panel.expand(); panel.resize(LEFT_RAIL_DEFAULT_WIDTH); }
    }
    const savedChat = readChatWidth();
    stableChatWidthRef.current = savedChat;
    if (!rightRef.current?.isCollapsed()) {
      const leftPx = pref ? LEFT_RAIL_COLLAPSED_WIDTH : LEFT_RAIL_DEFAULT_WIDTH;
      const totalPx = getGroupContentWidth() || readViewportNetWidth();
      if (totalPx > 0 && groupRef.current) groupRef.current.setLayout(computeWorkbenchToggleLayout({ totalWidth: totalPx, leftWidth: leftPx, chatWidth: savedChat, collapsingRight: false }));
      else chatRef.current?.resize(clampChatRestoreWidth(savedChat, totalPx, leftPx));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅在项目切换时同步左栏与对话区偏好
  }, [hasProject, onArtifactsOpenChange]);

  useEffect(() => {
    const el = panelsContainerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => { if (userLeftCollapsedRef.current && leftRef.current && !leftRef.current.isCollapsed()) leftRef.current.collapse(); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [leftRef]);

  const getGroupContentWidth = () => {
    const sum = (leftRef.current?.getSize().inPixels ?? 0) + (chatRef.current?.getSize().inPixels ?? 0) + (rightRef.current?.getSize().inPixels ?? 0);
    return sum > 0 ? Math.round(sum) : (panelsContainerRef.current?.clientWidth ?? 0);
  };
  const getLeftWidth = () => {
    if (userLeftCollapsedRef.current) return LEFT_RAIL_COLLAPSED_WIDTH;
    const live = Math.round(leftRef.current?.getSize().inPixels ?? 0);
    if (!rightCollapsedRef.current && live > 0 && live <= LEFT_RAIL_MAX_WIDTH) stableLeftWidthRef.current = live;
    return stableLeftWidthRef.current;
  };
  function startDrag(left: boolean) {
    if (left) draggingLeftRef.current = true;
    draggingChatRef.current = true;
    window.addEventListener("pointerup", () => {
      draggingLeftRef.current = false; draggingChatRef.current = false;
      schedulePointerUpChatClamp({
        canClamp: () => hasProject && !rightCollapsedRef.current && !rightRef.current?.isCollapsed(),
        getChatWidth: () => chatRef.current?.getSize().inPixels ?? 0, getTotalWidth: getGroupContentWidth, getLeftWidth,
        setLayout: layout => groupRef.current?.setLayout(layout), onClamped: w => { stableChatWidthRef.current = w; },
      });
    }, { once: true });
  }
  function toggleLeft(event: MouseEvent<HTMLButtonElement>) {
    const panel = leftRef.current;
    if (!panel) return;
    const expanding = panel.isCollapsed();
    prepareLeftMotion(!expanding, event.detail !== 0);
    commitLeftCollapsed(!expanding);
    if (expanding) { panel.expand(); panel.resize(LEFT_RAIL_DEFAULT_WIDTH); }
    else panel.collapse();
  }
  const toggleRight = createWorkbenchToggleHandler({
    getTotalWidth: () => (groupRef.current ? getGroupContentWidth() : 0), getLeftWidth,
    getChatWidth: () => stableChatWidthRef.current, isRightCollapsed: () => rightRef.current?.isCollapsed() ?? rightCollapsedRef.current,
    setRightCollapsed: commitRightCollapsed, setLayout: layout => groupRef.current?.setLayout(layout),
    collapseRight: () => rightRef.current?.collapse(), expandRight: () => rightRef.current?.expand(),
  });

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
    if (panel?.isCollapsed()) { prepareLeftMotion(false, false); commitLeftCollapsed(false); panel.expand(); panel.resize(LEFT_RAIL_DEFAULT_WIDTH); }
    onSearchProjects?.();
  }

  const renderLeftColumn = (collapsed: boolean) => (
    <LeftRailColumn collapsed={collapsed} onToggleCollapse={toggleLeft} onExpandAndSearch={collapsed ? handleExpandAndSearch : undefined}
      onSearchProjects={onSearchProjects} onCreateProject={onCreateProject} modeLabel={modeLabel} settingsContent={settingsContent}>{left}</LeftRailColumn>
  );
  const centerColumn = (
    <CenterRailColumn projectTitle={projectTitle} rightCollapsed={rightCollapsed} hasProject={hasProject}
      connectionWarning={connectionWarning} onOpenSessions={() => setSessionsOpen(true)} onOpenArtifacts={() => setArtifactsOpen(true)}>{center}</CenterRailColumn>
  );

  return (
    <ShellLayoutContext.Provider value={shellLayout}>
      <div className={cn("bg-background flex h-dvh min-h-0 min-w-0 flex-col overflow-x-hidden", className)}>
        <div ref={panelsContainerRef} onPointerDownCapture={stopPanelMotion} onKeyDownCapture={stopPanelMotion}
          className="relative hidden min-h-0 min-w-0 flex-1 lg:flex">
          <ResizablePanelGroup key={hasProject ? "with-workbench" : "chat-only"} id="studio-shell"
            groupRef={groupRef} className="h-full w-full" orientation="horizontal">
            <ResizablePanel id="sessions" panelRef={leftRef} collapsible collapsedSize={LEFT_RAIL_COLLAPSED_WIDTH}
              defaultSize={(hasProject ? readLeftCollapsedPreference() : leftCollapsed) ? LEFT_RAIL_COLLAPSED_WIDTH : LEFT_RAIL_DEFAULT_WIDTH}
              minSize={180} maxSize={LEFT_RAIL_MAX_WIDTH} className="bg-sidebar text-sidebar-foreground"
              onResize={panelSize => {
                const panel = leftRef.current;
                if (!panel) return;
                const actualCollapsed = panel.isCollapsed();
                if (!actualCollapsed && !rightRef.current?.isCollapsed() && !rightCollapsed && panelSize.inPixels <= LEFT_RAIL_MAX_WIDTH) {
                  stableLeftWidthRef.current = Math.round(panelSize.inPixels);
                }
                if (draggingLeftRef.current) commitLeftCollapsed(actualCollapsed);
                else if (userLeftCollapsedRef.current && !actualCollapsed) panel.collapse();
                else setLeftCollapsed(actualCollapsed);
              }}>
              <aside className="h-full min-h-0 overflow-hidden" aria-label="会话列表">{renderLeftColumn(leftCollapsed)}</aside>
            </ResizablePanel>
            <ResizableHandle onPointerDown={() => startDrag(true)} />
            <ResizablePanel id="chat" panelRef={chatRef}
              defaultSize={hasProject ? clampChatRestoreWidth(readChatWidth(), readViewportNetWidth(), readLeftCollapsedPreference() ? LEFT_RAIL_COLLAPSED_WIDTH : LEFT_RAIL_DEFAULT_WIDTH) : undefined}
              minSize={CHAT_RAIL_MIN_WIDTH} maxSize="100%"
              className="bg-chat min-h-0 min-w-0"
              onResize={panelSize => {
                if (!hasProject || rightCollapsedRef.current || rightRef.current?.isCollapsed()) return;
                stableChatWidthRef.current = syncChatWidthOnResize({
                  panelWidth: panelSize.inPixels, totalWidth: getGroupContentWidth(), leftWidth: getLeftWidth(),
                  draggingChat: draggingChatRef.current, setLayout: layout => groupRef.current?.setLayout(layout),
                });
              }}>
              <main className="flex h-full min-h-0 w-full flex-col overflow-hidden">{centerColumn}</main>
            </ResizablePanel>
            {hasProject && (
              <>
                <ResizableHandle onPointerDown={() => startDrag(false)} />
                <ResizablePanel id="workbench" panelRef={rightRef} collapsible collapsedSize={0}
                  minSize={WORKBENCH_MIN_WIDTH} className="bg-desk"
                  onResize={() => commitRightCollapsed(rightRef.current?.isCollapsed() ?? false)}>
                  <aside ref={rightContentRef} tabIndex={-1} className="h-full min-h-0 overflow-y-auto" aria-label="工作台">{right}</aside>
                </ResizablePanel>
              </>
            )}
          </ResizablePanelGroup>
          {hasProject ? <WorkbenchToggle collapsed={rightCollapsed} onToggle={toggleRight} /> : null}
        </div>
        <div className="bg-chat flex min-h-0 min-w-0 flex-1 overflow-x-hidden lg:hidden">
          <main className="flex h-full min-h-0 w-full flex-col overflow-hidden">{centerColumn}</main>
        </div>
        <ShellSheets sessionsOpen={sessionsOpen} onSessionsOpenChange={setSessionsOpen} sessionsContent={renderLeftColumn(false)}
          hasProject={hasProject} artifactsOpen={isArtifactsOpen && !desktop} onArtifactsOpenChange={setArtifactsOpen} artifactsContent={right} />
      </div>
    </ShellLayoutContext.Provider>
  );
}
