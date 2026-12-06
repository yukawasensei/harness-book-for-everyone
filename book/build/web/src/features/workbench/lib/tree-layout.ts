/** 工作面板文件树内嵌并排所需的最小宽度（px）。 */
export const WORK_PANEL_INLINE_TREE_MIN_WIDTH = 720;

/** 当已有文件标签打开且工作面板宽度不足以并排显示时，文件树切换为浮层模式。 */
export function isTreeOverlayMode(containerWidth: number, hasOpenTabs: boolean): boolean {
  return hasOpenTabs && containerWidth < WORK_PANEL_INLINE_TREE_MIN_WIDTH;
}

/** 从并排模式进入浮层模式时默认收起文件树，避免遮挡正文。 */
export function resolveTreeOpenOnLayoutChange(
  prevTreeOpen: boolean,
  prevOverlay: boolean,
  nextOverlay: boolean,
): boolean {
  if (!prevOverlay && nextOverlay) return false;
  return prevTreeOpen;
}
