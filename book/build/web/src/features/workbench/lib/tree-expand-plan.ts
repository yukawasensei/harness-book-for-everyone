/** 产物正文面板下限（与 Workbench 内容面板 minSize 一致）。 */
export const WORKBENCH_CONTENT_MIN_PX = 460;
/** 文件树展开后的目标宽度。 */
export const TREE_EXPANDED_PX = 180;

/**
 * 判断把文件树扩到 target 后，正文面板是否仍不低于下限。
 * contentWidthPx / treeWidthPx 取自当前面板实测像素。
 */
export function canExpandTreeInline(
  contentWidthPx: number,
  treeWidthPx: number,
  targetTreePx: number = TREE_EXPANDED_PX,
  contentMinPx: number = WORKBENCH_CONTENT_MIN_PX,
): boolean {
  const delta = Math.max(0, targetTreePx - treeWidthPx);
  return contentWidthPx - delta >= contentMinPx;
}

export type TreeExpandPlan = "inline" | "collapse-sessions" | "sheet";

/**
 * 展开文件树的退让规则：优先就地展开；空间不够且项目栏仍开着则先收起项目栏；
 * 再不行则用抽屉，避免按钮静默无效，也不压低正文下限。
 */
export function planArtifactTreeExpand(input: {
  contentWidthPx: number;
  treeWidthPx: number;
  sessionsCollapsed: boolean;
}): TreeExpandPlan {
  if (canExpandTreeInline(input.contentWidthPx, input.treeWidthPx)) return "inline";
  if (!input.sessionsCollapsed) return "collapse-sessions";
  return "sheet";
}
