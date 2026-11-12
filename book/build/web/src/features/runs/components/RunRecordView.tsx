import type { RunRecordResponse, RunRecordSummary } from "@server/protocol";
import { Alert } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { stageNames } from "@/features/artifacts";
import { formatLocalDateTime } from "@/lib/format/date-time";
import { eventModels } from "../lib/event-model";
import { recordModel } from "../lib/record-model";
import { RunStatus } from "./RunStatus";
import { RunEvent } from "./RunEvent";

export function RunRecordView({ record, summary }: { record: RunRecordResponse; summary?: RunRecordSummary }) {
  const model = recordModel(record, summary);
  const events = eventModels(record.events);
  const fields = [
    ["工序", model.stage ? stageNames[model.stage] : "工序未知"], ["模型", model.model ?? "暂无记录"],
    ["开始时间", formatLocalDateTime(model.startedAt)],
    ["耗时", model.durationMs === null ? "暂无记录" : `${(model.durationMs / 1000).toFixed(1)} 秒`],
    ["轮数", model.turns ?? "暂无记录"],
    ["token 用量", model.tokens === null ? "暂无记录" : `${model.tokens} 个 token`],
    ["输入 token", model.input ?? "暂无记录"], ["输出 token", model.output ?? "暂无记录"],
  ];
  return (
    <ScrollArea className="h-full">
      <div className="space-y-3 p-3" aria-label="运行记录">
        <Card className="gap-2.5 py-3">
          <CardHeader className="px-3 py-0">
            <CardTitle className="flex flex-wrap items-center gap-2 text-sm">
              运行记录 <RunStatus reason={model.stopReason} hasErrors={summary?.has_errors || events.some(e => e.rejected || e.kind === "error")} />
            </CardTitle>
          </CardHeader>
          <CardContent className="px-3 py-0">
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {fields.map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-muted-foreground text-xs">{label}</dt>
                  <dd className="break-words font-medium text-foreground">{value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
        {model.warnings.map(warning => <Alert key={warning} variant="warning">{warning}</Alert>)}
        <p className="text-muted-foreground text-xs">只读 · 按文件顺序显示，事件标注原始行号</p>
        {events.map(event => <RunEvent key={event.id} event={event} />)}
        {!events.length && <Alert>这次运行还没有可显示的事件。</Alert>}
      </div>
    </ScrollArea>
  );
}
