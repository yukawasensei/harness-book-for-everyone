import type { WorkspaceEntry, WorkspaceEvent, WorkspaceFileEntry } from "@server/protocol";

export type FileTreeDirectory = {
  kind: "directory";
  path: string;
  name: string;
  readOnly: boolean;
  hasError: boolean;
  hasWarning: boolean;
  hasStale: boolean;
  hasAgentChange: boolean;
  children: FileTreeNode[];
};

export type FileTreeFile = {
  kind: "file";
  path: string;
  name: string;
  entry: WorkspaceFileEntry;
  readOnly: boolean;
  agentChanged: boolean;
};

export type FileTreeNode = FileTreeDirectory | FileTreeFile;

export function isHiddenWorkspacePath(path: string): boolean {
  return path.split("/").some(seg => seg === ".reelloom");
}

export function isReadOnlyWorkspacePath(path: string): boolean {
  return path === "board/compiled" || path.startsWith("board/compiled/");
}

function makeDirectory(path: string, name: string): FileTreeDirectory {
  return {
    kind: "directory",
    path,
    name,
    readOnly: isReadOnlyWorkspacePath(path),
    hasError: false,
    hasWarning: false,
    hasStale: false,
    hasAgentChange: false,
    children: [],
  };
}

function finalizeTree(nodes: FileTreeNode[]): FileTreeNode[] {
  nodes.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "directory" ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { numeric: true });
  });
  for (const node of nodes) {
    if (node.kind !== "directory") continue;
    finalizeTree(node.children);
    for (const child of node.children) {
      if (child.kind === "directory") {
        node.hasError ||= child.hasError;
        node.hasWarning ||= child.hasWarning;
        node.hasStale ||= child.hasStale;
        node.hasAgentChange ||= child.hasAgentChange;
      } else {
        node.hasError ||= child.entry.check.status === "error";
        node.hasWarning ||= child.entry.check.status === "warning";
        node.hasStale ||= child.entry.stale;
        node.hasAgentChange ||= child.agentChanged;
      }
    }
  }
  return nodes;
}

export function buildFileTree(
  entries: readonly WorkspaceEntry[],
  agentChangedPaths?: ReadonlySet<string>,
): FileTreeNode[] {
  const roots: FileTreeNode[] = [];
  const dirs = new Map<string, FileTreeDirectory>();
  const seenFiles = new Set<string>();

  const ensureDir = (dirPath: string): FileTreeDirectory => {
    const existing = dirs.get(dirPath);
    if (existing) return existing;
    const segments = dirPath.split("/");
    const name = segments[segments.length - 1]!;
    const dir = makeDirectory(dirPath, name);
    dirs.set(dirPath, dir);
    if (segments.length === 1) {
      roots.push(dir);
    } else {
      ensureDir(segments.slice(0, -1).join("/")).children.push(dir);
    }
    return dir;
  };

  for (const entry of entries) {
    const normalized = entry.path.replace(/^\/+|\/+$/g, "");
    if (!normalized || isHiddenWorkspacePath(normalized)) continue;
    if (entry.kind === "directory") {
      ensureDir(normalized);
      continue;
    }
    if (seenFiles.has(normalized)) continue;
    seenFiles.add(normalized);
    const segments = normalized.split("/");
    const name = segments[segments.length - 1]!;
    const node: FileTreeFile = {
      kind: "file",
      path: normalized,
      name,
      entry: { ...entry, path: normalized },
      readOnly: entry.read_only || isReadOnlyWorkspacePath(normalized),
      agentChanged: Boolean(agentChangedPaths?.has(normalized)),
    };
    if (segments.length === 1) {
      roots.push(node);
    } else {
      ensureDir(segments.slice(0, -1).join("/")).children.push(node);
    }
  }

  return finalizeTree(roots);
}

export function filterFileTree(nodes: readonly FileTreeNode[], query: string): FileTreeNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...nodes];
  const result: FileTreeNode[] = [];
  for (const node of nodes) {
    const matched = node.name.toLowerCase().includes(q) || node.path.toLowerCase().includes(q);
    if (node.kind === "file") {
      if (matched) result.push(node);
      continue;
    }
    if (matched) {
      result.push(node);
      continue;
    }
    const children = filterFileTree(node.children, q);
    if (children.length > 0) result.push({ ...node, children });
  }
  return result;
}

export function collectDirectoryPaths(nodes: readonly FileTreeNode[]): string[] {
  const paths: string[] = [];
  for (const node of nodes) {
    if (node.kind !== "directory") continue;
    paths.push(node.path, ...collectDirectoryPaths(node.children));
  }
  return paths;
}

export function extractLatestRunChangedPaths(
  events: readonly WorkspaceEvent[] | undefined,
): Set<string> {
  const changed = new Set<string>();
  if (!events?.length) return changed;

  let latestRunId: string | null = null;
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const ev = events[i]!;
    if (ev.type === "run_started" && ev.run_id) {
      latestRunId = ev.run_id;
      break;
    }
  }
  if (!latestRunId) {
    for (let i = events.length - 1; i >= 0; i -= 1) {
      const ev = events[i]!;
      if (ev.type === "file_changed" && ev.data.actor === "agent" && ev.run_id) {
        latestRunId = ev.run_id;
        break;
      }
    }
  }
  if (!latestRunId) return changed;

  for (const ev of events) {
    if (ev.type === "file_changed" && ev.data.actor === "agent" && ev.run_id === latestRunId) {
      changed.add(ev.data.path);
    }
  }
  return changed;
}

export function validateWorkspacePath(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return "请输入文件路径";
  if (trimmed.startsWith("/") || trimmed.endsWith("/")) {
    return "请使用工作区相对路径，且不能以 / 开头或结尾";
  }
  if (/[\\\0]|^[A-Za-z]:/.test(trimmed)) {
    return "路径不能包含反斜杠或盘符";
  }
  const segments = trimmed.split("/");
  if (segments.some(seg => !seg || seg === "." || seg === "..")) {
    return "路径不能包含空段、. 或 ..";
  }
  if (segments.includes(".reelloom")) {
    return "不允许操作 .reelloom 系统目录";
  }
  if (isReadOnlyWorkspacePath(trimmed)) {
    return "board/compiled/ 为只读产物目录";
  }
  if (segments.some(seg => /^\.env(?:\.|$)/i.test(seg))) {
    return "不允许操作环境配置文件";
  }
  return null;
}
