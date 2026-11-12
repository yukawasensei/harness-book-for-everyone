import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import type { RunRecordsResponse } from "../../../../../../src/server/protocol.js";
import { Button } from "@/components/ui/button";
import { endpoints } from "@/lib/api";
import { RunRecordView, runRecordsQuery } from "@/features/runs";

export function RunRecordDetail({
  projectId,
  recordId,
  onBack,
}: {
  projectId: string;
  recordId: string;
  onBack: () => void;
}) {
  const client = useQueryClient();
  const runKey = runRecordsQuery(projectId, true).queryKey;
  const summary = client.getQueryData<RunRecordsResponse>(runKey)?.records.find(r => r.id === recordId);
  const query = useQuery({
    queryKey: ["run-record", projectId, recordId],
    queryFn: ({ signal }) => endpoints.runRecords.get(projectId, recordId, signal),
    refetchInterval: q => {
      const data = q.state.data;
      if (!data) return 5000;
      return data.events.some(row => (row.event as { customType?: string } | undefined)?.customType === "stage_run_end") ? false : 5000;
    },
    retry: false,
  });

  return (
    <div className="space-y-3 text-xs" aria-label="运行记录详情">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer -ml-2"
        onClick={onBack}
      >
        <ChevronLeft className="size-3.5 mr-1" />
        返回运行列表
      </Button>

      {query.isError ? (
        <p role="alert" className="text-destructive">
          运行记录读取失败：{query.error.message}
        </p>
      ) : query.isLoading || !query.data ? (
        <p className="text-muted-foreground">正在读取运行记录…</p>
      ) : (
        <RunRecordView record={query.data} summary={summary} />
      )}
    </div>
  );
}
