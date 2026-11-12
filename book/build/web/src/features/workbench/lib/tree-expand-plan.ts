export type TreeExpandPlan = "sheet";
/** U09: all widths use an overlay; opening the tree never changes shell panels. */
export function planArtifactTreeExpand(_input?: {
  contentWidthPx: number;
  treeWidthPx: number;
  sessionsCollapsed: boolean;
}): TreeExpandPlan {
  return "sheet";
}
