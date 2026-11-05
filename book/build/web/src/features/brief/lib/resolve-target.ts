import type { Bible } from "@contracts";

export type ResolvedTarget = {
  id: string;
  name: string | null;
  missing: boolean;
};

/** 从采用设定集解析 C/P/L 目标名称；找不到则标警告。 */
export function resolveExceptionTarget(
  bible: Bible | null | undefined,
  targetId: string,
): ResolvedTarget {
  if (!bible) return { id: targetId, name: null, missing: true };
  const entry = [...bible.characters, ...bible.props, ...bible.locations]
    .find(item => item.id === targetId);
  if (!entry) return { id: targetId, name: null, missing: true };
  return { id: targetId, name: entry.name, missing: false };
}

export function formatExceptionTarget(resolved: ResolvedTarget): string {
  if (resolved.name) return `${resolved.id} ${resolved.name}`;
  return resolved.id;
}
