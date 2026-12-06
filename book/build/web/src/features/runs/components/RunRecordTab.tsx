import { useQuery } from "@tanstack/react-query";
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
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground inline-flex cursor-pointer items-center rounded-xs text-xs font-normal underline-offset-4 transition-colors duration-fast hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          查看运行记录
        </button>
      </DialogTrigger>
      <DialogContent className="w-[min(94vw,52rem)] max-w-none gap-2 p-4" aria-describedby={undefined}>
        <DialogTitle className="pr-8">本轮运行记录</DialogTitle>
        <RunRecordTab projectId={projectId} recordId={recordId} />
      </DialogContent>
    </Dialog>
  );
}
