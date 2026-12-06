import { useQuery } from "@tanstack/react-query";
import { queryKeys, workspaceChatApi } from "@/lib/api";

export function useProjectFileList(projectId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.files(projectId ?? ""),
    enabled: Boolean(projectId),
    queryFn: ({ signal }) => workspaceChatApi.listFiles(projectId!, signal),
  });
}
