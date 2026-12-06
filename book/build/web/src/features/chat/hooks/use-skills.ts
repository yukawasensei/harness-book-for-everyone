import { useQuery } from "@tanstack/react-query";
import { queryKeys, workspaceChatApi } from "@/lib/api";

export function useSkills(enabled = true) {
  return useQuery({
    queryKey: queryKeys.skills,
    enabled,
    staleTime: 5 * 60_000,
    queryFn: ({ signal }) => workspaceChatApi.listSkills(signal),
  });
}
