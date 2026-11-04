import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { SourceView } from "@/features/artifacts";
import type { RunEventModel } from "../lib/event-model";

function JsonBlock({ value }: { value: unknown }) {
  return <div className="min-w-0 max-w-full overflow-x-auto"><SourceView value={value} /></div>;
}

export function RunEvent({ event }: { event: RunEventModel }) {
  const body = <>
    {event.text && (event.rejected || event.kind === "error"
      ? <Alert variant="destructive" className="break-words">{event.text}</Alert>
      : <pre className="max-w-full whitespace-pre-wrap break-words font-mono text-xs leading-relaxed">{event.text}</pre>)}
    {event.value !== undefined && <JsonBlock value={event.value} />}
  </>;
  return (
    <Card className="min-w-0 max-w-full gap-2 overflow-hidden py-3" aria-label={`${event.title}，第 ${event.line} 行`}>
      <CardHeader className="px-3 py-0">
        <CardTitle className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-xs">
          <span className="min-w-0 break-words">{event.title}</span>
          <span className="text-muted-foreground shrink-0 font-normal">第 {event.line} 行</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="min-w-0 max-w-full space-y-2 overflow-hidden px-3 py-0">
        {event.warnings.map(warning => <Alert key={warning} variant="warning" className="break-words">{warning}</Alert>)}
        {event.collapsed ? <Collapsible>
          <CollapsibleTrigger asChild><Button variant="ghost" size="sm" className="shrink-0">展开内容</Button></CollapsibleTrigger>
          <CollapsibleContent className="min-w-0 pt-2">{body}</CollapsibleContent>
        </Collapsible> : body}
        <Collapsible>
          <CollapsibleTrigger asChild><Button variant="ghost" size="sm" className="shrink-0">原始 JSON</Button></CollapsibleTrigger>
          <CollapsibleContent className="min-w-0 pt-2"><JsonBlock value={event.raw.event ?? event.raw} /></CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  );
}
