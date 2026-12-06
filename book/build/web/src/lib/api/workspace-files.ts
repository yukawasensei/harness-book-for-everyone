import type {
  WorkspaceAssembleBoardRequest,
  WorkspaceAssembleBoardResponse,
  WorkspaceChangedFile,
  WorkspaceDeleteFileRequest,
  WorkspaceDeleteFileResponse,
  WorkspaceDiffQuery,
  WorkspaceDiffResponse,
  WorkspaceDiffVersion,
  WorkspaceErrorResponse,
  WorkspaceFile,
  WorkspaceFilesResponse,
  WorkspaceMoveFileRequest,
  WorkspaceMoveFileResponse,
  WorkspaceRestoreFileRequest,
  WorkspaceSaveFileRequest,
  WorkspaceSnapshotsResponse,
} from "@server/protocol";
import { authorizationHeaders } from "./client.js";

export const workspaceFileKeys = {
  files: (id: string) => ["project", id, "files"] as const,
  file: (id: string, path: string) => ["project", id, "file", path] as const,
  snapshots: (id: string) => ["project", id, "snapshots"] as const,
  timeline: (id: string) => ["project", id, "timeline"] as const,
  diff: (
    id: string,
    path: string,
    base: WorkspaceDiffVersion,
    target: WorkspaceDiffVersion,
  ) => ["project", id, "diff", path, base, target] as const,
};

export class WorkspaceApiError extends Error {
  constructor(
    readonly status: number,
    readonly code?: WorkspaceErrorResponse["code"],
    readonly details?: unknown,
    detail?: string,
  ) {
    super(detail ?? `请求失败：${status}`);
  }
}

export function isVersionConflict(
  error: unknown,
): error is WorkspaceApiError & { details: WorkspaceChangedFile } {
  if (!(error instanceof WorkspaceApiError)) return false;
  if (error.status !== 409 || error.code !== "version_conflict") return false;
  const details = error.details as Partial<WorkspaceChangedFile> | undefined;
  return Boolean(
    details &&
      typeof details.path === "string" &&
      (details.current_hash === null || typeof details.current_hash === "string"),
  );
}

export function isDestinationExists(
  error: unknown,
): error is WorkspaceApiError & { details?: WorkspaceChangedFile } {
  return (
    error instanceof WorkspaceApiError &&
    error.status === 409 &&
    error.code === "destination_exists"
  );
}

function projectBase(projectId: string): string {
  return `/api/projects/${encodeURIComponent(projectId)}`;
}

async function rawRequest(
  path: string,
  options: {
    method?: "GET" | "POST" | "PUT" | "DELETE";
    body?: unknown;
    signal?: AbortSignal;
  } = {},
): Promise<Response> {
  const method = options.method ?? (options.body === undefined ? "GET" : "POST");
  const hasBody = options.body !== undefined && method !== "GET";
  const headers: Record<string, string> = {
    ...authorizationHeaders(),
    ...(hasBody ? { "Content-Type": "application/json" } : {}),
  };
  const response = await fetch(path, {
    method,
    headers,
    ...(hasBody ? { body: JSON.stringify(options.body) } : {}),
    signal: options.signal,
  });
  if (response.status === 401) {
    throw new WorkspaceApiError(
      401,
      "unauthorized",
      undefined,
      headers.Authorization ? "令牌无效或已失效" : "未填写访问令牌",
    );
  }
  if (!response.ok) {
    const text = await response.text();
    let parsed: Partial<WorkspaceErrorResponse> | null = null;
    try {
      if (text) parsed = JSON.parse(text) as Partial<WorkspaceErrorResponse>;
    } catch {
      /* 非 JSON 错误体直接回退为文本 */
    }
    throw new WorkspaceApiError(
      response.status,
      parsed?.code,
      parsed?.details,
      parsed?.error ?? (text || undefined),
    );
  }
  return response;
}

async function jsonRequest<T>(
  path: string,
  options?: { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown; signal?: AbortSignal },
): Promise<T> {
  return (await rawRequest(path, options)).json() as Promise<T>;
}

function parseFilename(header: string | null): string {
  if (!header) return "storyboard.md";
  const utf8 = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header);
  if (utf8?.[1]) {
    try {
      return decodeURIComponent(utf8[1].trim().replace(/^"|"$/g, ""));
    } catch {
      return utf8[1].trim();
    }
  }
  const plain = /filename\s*=\s*(?:"([^"]+)"|([^;]+))/i.exec(header);
  return (plain?.[1] ?? plain?.[2])?.trim() || "storyboard.md";
}

export function listWorkspaceFiles(projectId: string, signal?: AbortSignal) {
  return jsonRequest<WorkspaceFilesResponse>(`${projectBase(projectId)}/files`, { signal });
}

export function getWorkspaceFile(projectId: string, path: string, signal?: AbortSignal) {
  return jsonRequest<WorkspaceFile>(
    `${projectBase(projectId)}/file?path=${encodeURIComponent(path)}`,
    { signal },
  );
}

export function saveWorkspaceFile(projectId: string, body: WorkspaceSaveFileRequest) {
  return jsonRequest<WorkspaceFile>(`${projectBase(projectId)}/file`, {
    method: "PUT",
    body,
  });
}

export function deleteWorkspaceFile(projectId: string, body: WorkspaceDeleteFileRequest) {
  return jsonRequest<WorkspaceDeleteFileResponse>(`${projectBase(projectId)}/file`, {
    method: "DELETE",
    body,
  });
}

export function moveWorkspaceFile(projectId: string, body: WorkspaceMoveFileRequest) {
  return jsonRequest<WorkspaceMoveFileResponse>(`${projectBase(projectId)}/file/move`, {
    method: "POST",
    body,
  });
}

export function listSnapshots(projectId: string, signal?: AbortSignal) {
  return jsonRequest<WorkspaceSnapshotsResponse>(`${projectBase(projectId)}/snapshots`, { signal });
}

export function getFileDiff(projectId: string, query: WorkspaceDiffQuery, signal?: AbortSignal) {
  const params = new URLSearchParams({
    path: query.path,
    base: query.base,
    target: query.target,
  });
  return jsonRequest<WorkspaceDiffResponse>(`${projectBase(projectId)}/diff?${params.toString()}`, {
    signal,
  });
}

export function restoreSnapshotFile(
  projectId: string,
  snapshotId: string,
  body: WorkspaceRestoreFileRequest,
) {
  return jsonRequest<WorkspaceFile>(
    `${projectBase(projectId)}/snapshots/${encodeURIComponent(snapshotId)}/restore`,
    { method: "POST", body },
  );
}

export function assembleBoard(projectId: string) {
  const body: WorkspaceAssembleBoardRequest = {};
  return jsonRequest<WorkspaceAssembleBoardResponse>(`${projectBase(projectId)}/board/assemble`, {
    method: "POST",
    body,
  });
}

export async function exportBoard(
  projectId: string,
  snapshotId?: string,
  signal?: AbortSignal,
): Promise<{ body: string; stale: boolean; filename: string }> {
  const suffix = snapshotId ? `?snapshot_id=${encodeURIComponent(snapshotId)}` : "";
  const response = await rawRequest(`${projectBase(projectId)}/board/export${suffix}`, { signal });
  const body = await response.text();
  return {
    body,
    stale: response.headers.get("X-Reelloom-Stale") === "true",
    filename: parseFilename(response.headers.get("Content-Disposition")),
  };
}
