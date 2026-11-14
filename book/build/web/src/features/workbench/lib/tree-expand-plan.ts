import { TREE_INLINE_MIN_WIDTH } from "./tree-panel-storage";

export type TreeExpandPlan = "inline" | "overlay";
/** Measure the workbench itself, including both draft and tree columns. */
export function planArtifactTreeExpand(input?: {
  contentWidthPx: number;
  treeWidthPx?: number;
  sessionsCollapsed?: boolean;
}): TreeExpandPlan {
  return (input?.contentWidthPx ?? 0) < TREE_INLINE_MIN_WIDTH ? "overlay" : "inline";
}
