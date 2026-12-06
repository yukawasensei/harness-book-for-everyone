import type { WorkspaceDiffVersion } from "@server/protocol";

export interface OpenFileTabInput {
  projectId: string;
  path: string;
  mode?: "preview" | "diff";
  base?: WorkspaceDiffVersion;
  target?: WorkspaceDiffVersion;
}

type Listener = (input: OpenFileTabInput) => void;

const listeners = new Map<string, Set<Listener>>();
const pending = new Map<string, OpenFileTabInput[]>();

export function openFileTab(input: OpenFileTabInput): void {
  const active = listeners.get(input.projectId);
  if (active && active.size > 0) {
    for (const listener of active) listener(input);
    return;
  }
  const queue = pending.get(input.projectId) ?? [];
  queue.push(input);
  pending.set(input.projectId, queue);
}

export function subscribeOpenFileTab(projectId: string, listener: Listener): () => void {
  const set = listeners.get(projectId) ?? new Set<Listener>();
  set.add(listener);
  listeners.set(projectId, set);

  const queued = pending.get(projectId);
  if (queued?.length) {
    pending.delete(projectId);
    for (const item of queued) listener(item);
  }

  return () => {
    const current = listeners.get(projectId);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) listeners.delete(projectId);
  };
}

export function resetOpenFileTabStore(): void {
  listeners.clear();
  pending.clear();
}
