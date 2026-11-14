export const TREE_PANEL_DEFAULT_WIDTH = 260;
export const TREE_PANEL_MIN_WIDTH = 200;
export const WORKBENCH_CONTENT_MIN_WIDTH = 360;
export const TREE_INLINE_MIN_WIDTH = WORKBENCH_CONTENT_MIN_WIDTH + TREE_PANEL_MIN_WIDTH;
export type TreePanelState = { open: boolean; width: number };

export function clampInlineTreeWidth(preferredWidth: number, contentWidth: number): number {
  const maxWidth = Math.max(TREE_PANEL_MIN_WIDTH, Math.floor(contentWidth) - WORKBENCH_CONTENT_MIN_WIDTH);
  return Math.min(Math.max(Math.round(preferredWidth), TREE_PANEL_MIN_WIDTH), maxWidth);
}
const defaults = (): TreePanelState => ({ open: false, width: TREE_PANEL_DEFAULT_WIDTH });
export function treePanelStorageKey(projectId: string): string {
  return `reelloom.workbench.tree-panel.${projectId}`;
}
export function loadTreePanel(projectId: string): TreePanelState {
  if (!projectId || typeof window === "undefined") return defaults();
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(treePanelStorageKey(projectId)) ?? "null");
    if (!value || typeof value !== "object") return defaults();
    const { open, width } = value as Partial<TreePanelState>;
    return {
      open: open === true,
      width: typeof width === "number" && Number.isFinite(width) && width >= TREE_PANEL_MIN_WIDTH
        ? width : TREE_PANEL_DEFAULT_WIDTH,
    };
  } catch { return defaults(); }
}
export function saveTreePanel(projectId: string, state: TreePanelState): void {
  if (!projectId || typeof window === "undefined") return;
  try { window.localStorage.setItem(treePanelStorageKey(projectId), JSON.stringify(state)); }
  catch { /* Storage may be unavailable or full. */ }
}
