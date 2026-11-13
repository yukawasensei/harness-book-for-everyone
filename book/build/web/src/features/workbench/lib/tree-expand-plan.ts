export type TreeExpandPlan = "inline" | "overlay";
/** Measure the workbench itself, including both draft and tree columns. */
export function planArtifactTreeExpand(input?: {
  contentWidthPx: number;
  treeWidthPx?: number;
  sessionsCollapsed?: boolean;
}): TreeExpandPlan {
  return (input?.contentWidthPx ?? 0) < 720 ? "overlay" : "inline";
}
