import type { usePanelRef } from "@/components/ui/resizable";
import type { ShellLayoutApi } from "./shell-layout";

type PanelRef = ReturnType<typeof usePanelRef>;

function expandPanel(panel: PanelRef["current"]) {
  if (!panel) return;
  panel.expand();
  if (panel.getSize().inPixels < 180) panel.resize(200);
}

/** 由 AppShell 的 panel ref / 折叠态派生 ShellLayoutApi。 */
export function buildShellLayoutApi(
  leftRef: PanelRef,
  rightRef: PanelRef,
  leftCollapsed: boolean,
  rightCollapsed: boolean,
): ShellLayoutApi {
  return {
    sessionsCollapsed: leftCollapsed,
    workbenchCollapsed: rightCollapsed,
    collapseSessions: () => leftRef.current?.collapse(),
    expandSessions: () => expandPanel(leftRef.current),
    toggleSessions: () => {
      const panel = leftRef.current;
      if (!panel) return;
      if (panel.isCollapsed()) expandPanel(panel);
      else panel.collapse();
    },
    collapseWorkbench: () => rightRef.current?.collapse(),
    expandWorkbench: () => rightRef.current?.expand(),
    toggleWorkbench: () => {
      const panel = rightRef.current;
      if (!panel) return;
      if (panel.isCollapsed()) panel.expand();
      else panel.collapse();
    },
  };
}
