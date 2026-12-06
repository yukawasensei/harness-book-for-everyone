import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  WorkspaceDeleteFileRequest,
  WorkspaceDiffVersion,
  WorkspaceMoveFileRequest,
  WorkspaceRestoreFileRequest,
  WorkspaceSaveFileRequest,
  WorkspaceTimelineResponse,
} from "@server/protocol";
import {
  assembleBoard,
  deleteWorkspaceFile,
  exportBoard,
  getFileDiff,
  getWorkspaceFile,
  listSnapshots,
  listWorkspaceFiles,
  moveWorkspaceFile,
  restoreSnapshotFile,
  saveWorkspaceFile,
  workspaceFileKeys,
} from "@/lib/api/workspace-files";

export function useWorkspaceFiles(projectId: string) {
  return useQuery({
    queryKey: workspaceFileKeys.files(projectId),
    queryFn: ({ signal }) => listWorkspaceFiles(projectId, signal),
    enabled: Boolean(projectId),
  });
}

export function useWorkspaceFile(projectId: string, path: string | null) {
  return useQuery({
    queryKey: workspaceFileKeys.file(projectId, path ?? ""),
    queryFn: path ? ({ signal }) => getWorkspaceFile(projectId, path, signal) : skipToken,
  });
}

export function useWorkspaceSnapshots(projectId: string) {
  return useQuery({
    queryKey: workspaceFileKeys.snapshots(projectId),
    queryFn: ({ signal }) => listSnapshots(projectId, signal),
    enabled: Boolean(projectId),
  });
}

export function useFileDiffQuery(
  projectId: string,
  path: string | null,
  base: WorkspaceDiffVersion | null,
  target: WorkspaceDiffVersion | null,
) {
  return useQuery({
    queryKey: workspaceFileKeys.diff(
      projectId,
      path ?? "",
      base ?? "workspace",
      target ?? "workspace",
    ),
    queryFn:
      path && base && target
        ? ({ signal }) => getFileDiff(projectId, { path, base, target }, signal)
        : skipToken,
    retry: false,
  });
}

export function useTimelineEvents(projectId: string) {
  return useQuery<WorkspaceTimelineResponse>({
    queryKey: workspaceFileKeys.timeline(projectId),
    queryFn: skipToken,
  });
}

export function useSaveFileMutation(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: WorkspaceSaveFileRequest) => saveWorkspaceFile(projectId, body),
    onSuccess: file => {
      client.setQueryData(workspaceFileKeys.file(projectId, file.path), file);
      void client.invalidateQueries({ queryKey: workspaceFileKeys.files(projectId) });
      void client.invalidateQueries({ queryKey: ["project", projectId, "diff", file.path] });
    },
  });
}

export function useDeleteFileMutation(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: WorkspaceDeleteFileRequest) => deleteWorkspaceFile(projectId, body),
    onSuccess: (_res, vars) => {
      client.removeQueries({ queryKey: workspaceFileKeys.file(projectId, vars.path) });
      void client.invalidateQueries({ queryKey: workspaceFileKeys.files(projectId) });
      void client.invalidateQueries({ queryKey: ["project", projectId, "diff", vars.path] });
    },
  });
}

export function useMoveFileMutation(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: WorkspaceMoveFileRequest) => moveWorkspaceFile(projectId, body),
    onSuccess: res => {
      client.removeQueries({ queryKey: workspaceFileKeys.file(projectId, res.from) });
      client.setQueryData(workspaceFileKeys.file(projectId, res.file.path), res.file);
      void client.invalidateQueries({ queryKey: workspaceFileKeys.files(projectId) });
    },
  });
}

export function useRestoreFileMutation(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (vars: { snapshotId: string; body: WorkspaceRestoreFileRequest }) =>
      restoreSnapshotFile(projectId, vars.snapshotId, vars.body),
    onSuccess: file => {
      client.setQueryData(workspaceFileKeys.file(projectId, file.path), file);
      void client.invalidateQueries({ queryKey: workspaceFileKeys.files(projectId) });
      void client.invalidateQueries({ queryKey: workspaceFileKeys.snapshots(projectId) });
      void client.invalidateQueries({ queryKey: ["project", projectId, "diff", file.path] });
    },
  });
}

export function useAssembleBoardMutation(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => assembleBoard(projectId),
    onSuccess: res => {
      if (res.file) {
        client.setQueryData(workspaceFileKeys.file(projectId, res.file.path), res.file);
      }
      void client.invalidateQueries({ queryKey: workspaceFileKeys.files(projectId) });
    },
  });
}

export function useExportBoardMutation(projectId: string) {
  return useMutation({
    mutationFn: (snapshotId?: string) => exportBoard(projectId, snapshotId),
  });
}
