import { useMutation, useQueryClient } from "@tanstack/react-query";
import { endpoints, queryKeys } from "@/lib/api";

export function useSendMessage(projectId: string, threadId = "main") {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (text: string) => endpoints.projects.message(projectId, text, threadId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.timeline(projectId, threadId) });
      void client.invalidateQueries({ queryKey: queryKeys.project(projectId) });
    },
  });
}
