import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { SourceView } from "@/features/artifacts";
import type { RunEventModel } from "../lib/event-model";

export function RunEvent({ event }: { event: RunEventModel }) {
  const body = <>
    {event.text && (event.rejected || event.kind === "error" ? <Alert variant="destructive">{event.text}</Alert>
      : <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed">{event.text}</pre>)}
    {event.value !== undefined && <SourceView value={event.value} />}
  </>;
  return (
    <Card className="min-w-0 gap-2 py-3" aria-label={`${event.title}，第 ${event.line} 行`}>
      <CardHeader className="px-3 py-0">
        <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span>{event.title}</span><span className="text-muted-foreground font-normal">第 {event.line} 行</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="min-w-0 space-y-2 px-3 py-0">
        {event.warnings.map(warning => <Alert key={warning} variant="warning">{warning}</Alert>)}
        {event.collapsed ? <Collapsible>
          <CollapsibleTrigger asChild><Button variant="ghost" size="sm">展开内容</Button></CollapsibleTrigger>
          <CollapsibleContent className="pt-2">{body}</CollapsibleContent>
        </Collapsible> : body}
        <Collapsible>
          <CollapsibleTrigger asChild><Button variant="ghost" size="sm">原始 JSON</Button></CollapsibleTrigger>
          <CollapsibleContent className="pt-2"><SourceView value={event.raw.event ?? event.raw} /></CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  );
}
