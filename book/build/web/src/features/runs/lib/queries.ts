import { endpoints } from "@/lib/api";

export const runRecordsKey = (projectId: string) => ["run-records", projectId] as const;
export function runRecordsQuery(projectId: string, expanded: boolean) {
  return {
    queryKey: runRecordsKey(projectId),
    queryFn: ({ signal }: { signal: AbortSignal }) => endpoints.runRecords.list(projectId, signal),
    enabled: Boolean(projectId) && expanded,
    refetchInterval: 5000,
  };
}
