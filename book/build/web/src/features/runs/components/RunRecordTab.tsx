import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/alert";
import { endpoints } from "@/lib/api";
import { runRecordsQuery } from "../lib/queries";
import { RunRecordView } from "./RunRecordView";

function RunRecordTab({ projectId, recordId }: { projectId: string; recordId: string }) {
  const { data } = useQuery(runRecordsQuery(projectId));
  const summary = data?.records.find(record => record.id === recordId);
  const query = useQuery({
    queryKey: ["run-record", projectId, recordId],
    queryFn: ({ signal }) => endpoints.runRecords.get(projectId, recordId, signal),
    retry: false,
  });
  if (query.error) return <div className="p-3"><Alert variant="destructive">运行记录读取失败：{query.error.message}</Alert></div>;
  if (!query.data) return <div className="p-3"><Alert>正在读取运行记录…</Alert></div>;
  return <RunRecordView record={query.data} summary={summary} />;
}

export function RunRecordDialog({ projectId, recordId }: { projectId: string; recordId: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm">查看运行记录</Button>
      </DialogTrigger>
      <DialogContent className="w-[min(94vw,52rem)] max-w-none gap-2 p-4" aria-describedby={undefined}>
        <DialogTitle className="pr-8">本轮运行记录</DialogTitle>
        <RunRecordTab projectId={projectId} recordId={recordId} />
      </DialogContent>
    </Dialog>
  );
}
