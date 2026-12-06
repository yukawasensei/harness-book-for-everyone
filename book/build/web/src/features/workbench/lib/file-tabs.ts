import type { WorkspaceDiffVersion } from "@server/protocol";

export type FileTabMode = "preview" | "edit" | "diff";

export interface FileTab {
  path: string;
  mode: FileTabMode;
  diffBase?: WorkspaceDiffVersion;
  diffTarget?: WorkspaceDiffVersion;
}

export interface FileTabsState {
  tabs: FileTab[];
  activePath: string | null;
}

export const EMPTY_FILE_TABS: FileTabsState = { tabs: [], activePath: null };

export function openTab(
  state: FileTabsState,
  input: {
    path: string;
    mode?: FileTabMode;
    diffBase?: WorkspaceDiffVersion;
    diffTarget?: WorkspaceDiffVersion;
  },
): FileTabsState {
  const existing = state.tabs.find(tab => tab.path === input.path);
  if (existing) {
    const updated: FileTab = {
      path: existing.path,
      mode: input.mode ?? existing.mode,
      diffBase: input.diffBase ?? existing.diffBase,
      diffTarget: input.diffTarget ?? existing.diffTarget,
    };
    return {
      tabs: state.tabs.map(tab => (tab.path === input.path ? updated : tab)),
      activePath: input.path,
    };
  }
  const created: FileTab = {
    path: input.path,
    mode: input.mode ?? "preview",
    ...(input.diffBase ? { diffBase: input.diffBase } : {}),
    ...(input.diffTarget ? { diffTarget: input.diffTarget } : {}),
  };
  return {
    tabs: [...state.tabs, created],
    activePath: input.path,
  };
}

export function closeTab(state: FileTabsState, path: string): FileTabsState {
  const index = state.tabs.findIndex(tab => tab.path === path);
  if (index === -1) return state;
  const tabs = state.tabs.filter(tab => tab.path !== path);
  if (state.activePath !== path) return { tabs, activePath: state.activePath };
  const nextActive = tabs[index]?.path ?? tabs[index - 1]?.path ?? null;
  return { tabs, activePath: nextActive };
}

export function focusTab(state: FileTabsState, path: string): FileTabsState {
  if (state.activePath === path) return state;
  if (!state.tabs.some(tab => tab.path === path)) return state;
  return { ...state, activePath: path };
}

export function setTabMode(
  state: FileTabsState,
  path: string,
  mode: FileTabMode,
  diff?: { base?: WorkspaceDiffVersion; target?: WorkspaceDiffVersion },
): FileTabsState {
  return {
    ...state,
    tabs: state.tabs.map(tab =>
      tab.path === path
        ? {
            ...tab,
            mode,
            ...(diff?.base !== undefined ? { diffBase: diff.base } : {}),
            ...(diff?.target !== undefined ? { diffTarget: diff.target } : {}),
          }
        : tab,
    ),
  };
}

export function renameTabPath(
  state: FileTabsState,
  fromPath: string,
  toPath: string,
): FileTabsState {
  const withoutTarget = state.tabs.filter(tab => tab.path !== toPath);
  const tabs = withoutTarget.map(tab =>
    tab.path === fromPath ? { ...tab, path: toPath } : tab,
  );
  const activePath = state.activePath === fromPath ? toPath : state.activePath;
  return { tabs, activePath };
}

export function formatTabLabels(paths: readonly string[]): Map<string, string> {
  const basenames = new Map<string, string[]>();
  for (const path of paths) {
    const base = path.split("/").pop() ?? path;
    const group = basenames.get(base) ?? [];
    group.push(path);
    basenames.set(base, group);
  }
  const labels = new Map<string, string>();
  for (const path of paths) {
    const base = path.split("/").pop() ?? path;
    const group = basenames.get(base)!;
    if (group.length <= 1) {
      labels.set(path, base);
      continue;
    }
    const parts = path.split("/");
    let depth = 2;
    while (depth < parts.length) {
      const candidate = parts.slice(-depth).join("/");
      const clashes = group.filter(other => other !== path && other.endsWith(`/${candidate}`));
      if (!clashes.length) break;
      depth += 1;
    }
    labels.set(path, parts.slice(-Math.min(depth, parts.length)).join("/"));
  }
  return labels;
}
