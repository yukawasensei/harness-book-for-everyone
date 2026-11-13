import { BRIEF_NODE_ID, flattenVisible, type TreeNode } from "./build-tree";
import { runRecordTabId, type WorkbenchTab } from "./tabs";

function parentIdOf(id: string, nodes: TreeNode[]): string | null {
  let found: string | null | undefined;
  function walk(list: TreeNode[], parent: string | null) {
    for (const node of list) {
      if (found !== undefined) return;
      if (node.id === id) {
        found = parent;
        return;
      }
      if (node.children) walk(node.children, node.id);
    }
  }
  walk(nodes, null);
  return found ?? null;
}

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

/** 当前活动节点不可见（未展开）时，回退到最近可见祖先，保证选中态落在树里看得到的行。 */
export function visibleActiveId(
  nodes: TreeNode[],
  expanded: ReadonlySet<string>,
  activeId: string | null,
): string | null {
  if (!activeId) return null;
  const visible = new Set(flattenVisible(nodes, expanded).map(node => node.id));
  if (visible.has(activeId)) return activeId;
  let current: string | null = activeId;
  while (current) {
    const parent = parentIdOf(current, nodes);
    if (parent && visible.has(parent)) return parent;
    current = parent;
  }
  return null;
}
