import { BRIEF_NODE_ID, type TreeNode } from "./build-tree";
import { runRecordTabId, type WorkbenchTab } from "./tabs";

/** 活动标签对应的最具体可打开节点。 */
export function activeNodeId(nodes: TreeNode[], active: WorkbenchTab): string | null {
  if (active.kind === "run-record") return runRecordTabId(active.recordId);
  if (active.kind === "brief") return BRIEF_NODE_ID;
  if (active.kind !== "artifact") return null;
  const flat: TreeNode[] = [];
  function walk(list: TreeNode[]) {
    for (const node of list) {
      flat.push(node);
      if (node.children) walk(node.children);
    }
  }
  walk(nodes);

  if (active.anchor) {
    const byAnchor = flat.find(
      node => node.openable && node.stage === active.stage && node.anchor === active.anchor,
    );
    if (byAnchor) return byAnchor.id;
  }
  if (active.version != null) {
    const byVersion = flat.find(
      node => node.kind === "version" && node.stage === active.stage && node.version === active.version,
    );
    if (byVersion) return byVersion.id;
  }
  return flat.find(node => node.kind === "stage" && node.stage === active.stage)?.id ?? null;
}
