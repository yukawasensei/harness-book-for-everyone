import { defaultExpandedIds, type TreeNode } from "./build-tree";

const storagePrefix = "reelloom.workbench.tree";

export function treeExpandStorageKey(projectId: string): string {
  return `${storagePrefix}.${projectId}`;
}

export function loadExpandedIds(projectId: string, nodes: TreeNode[]): Set<string> {
  const fallback = new Set(defaultExpandedIds(nodes));
  if (!projectId || typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(treeExpandStorageKey(projectId));
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;
    const ids = parsed.filter((id): id is string => typeof id === "string");
    return ids.length ? new Set(ids) : fallback;
  } catch {
    return fallback;
  }
}

export function saveExpandedIds(projectId: string, expanded: ReadonlySet<string>): void {
  if (!projectId || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      treeExpandStorageKey(projectId),
      JSON.stringify([...expanded]),
    );
  } catch {
    /* 隐私模式或配额满时忽略 */
  }
}
