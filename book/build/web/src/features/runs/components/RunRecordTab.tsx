import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { RunRecordsResponse } from "@server/protocol";
import { Alert } from "@/components/ui/alert";
import { endpoints } from "@/lib/api";
import { runRecordsKey } from "../lib/queries";
import { RunRecordView } from "./RunRecordView";

export function RunRecordTab({ projectId, recordId }: { projectId: string; recordId: string }) {
  const client = useQueryClient();
  const summary = client.getQueryData<RunRecordsResponse>(runRecordsKey(projectId))?.records.find(record => record.id === recordId);
  const query = useQuery({
    queryKey: ["run-record", projectId, recordId],
    queryFn: ({ signal }) => endpoints.runRecords.get(projectId, recordId, signal),
    refetchInterval: query => query.state.data?.events.some(row => row.event?.customType === "stage_run_end") ? false : 5000,
    retry: false,
  });
  if (query.error) return <div className="p-3"><Alert variant="destructive">运行记录读取失败：{query.error.message}</Alert></div>;
  if (!query.data) return <div className="p-3"><Alert>正在读取运行记录…</Alert></div>;
  return <RunRecordView record={query.data} summary={summary} />;
}
