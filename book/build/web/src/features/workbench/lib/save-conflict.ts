import type { WorkspaceSaveFileRequest } from "@server/protocol";
import { isVersionConflict } from "@/lib/api/workspace-files";

export interface SaveConflict {
  path: string;
  baseHash: string | null;
  currentHash: string | null;
  draftContent: string;
  message: string;
}

export function isDraftDirty(draft: string | undefined, serverContent: string): boolean {
  return draft !== undefined && draft !== serverContent;
}

export function buildConflictState(
  error: unknown,
  path: string,
  baseHash: string | null,
  draftContent: string,
): SaveConflict | null {
  if (!isVersionConflict(error)) return null;
  return {
    path,
    baseHash,
    currentHash: error.details.current_hash,
    draftContent,
    message: "文件已被 agent 修改",
  };
}

export function resolveOverwritePayload(conflict: SaveConflict): WorkspaceSaveFileRequest {
  return {
    path: conflict.path,
    content: conflict.draftContent,
    base_hash: conflict.currentHash,
  };
}
