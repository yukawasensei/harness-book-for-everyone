import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { WorkspaceCreateProjectRequest } from "@server/protocol";
import { queryKeys, workspaceChatApi } from "@/lib/api";

export function useProjects() {
  return useQuery({
    queryKey: queryKeys.projects,
    queryFn: ({ signal }) => workspaceChatApi.listProjects(signal),
  });
}

export function useCreateProject() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: WorkspaceCreateProjectRequest = {}) =>
      workspaceChatApi.createProject(body),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.projects });
    },
  });
}
