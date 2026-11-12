import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { SourceView } from "@/features/artifacts";
import type { RunEventModel } from "../lib/event-model";

function JsonBlock({ value }: { value: unknown }) {
  return <div className="overflow-x-auto"><SourceView value={value} /></div>;
}

export function RunEvent({ event }: { event: RunEventModel }) {
  const [contentOpen, setContentOpen] = useState(false);
  const [jsonOpen, setJsonOpen] = useState(false);

  const body = (
    <>
      {event.text && (event.rejected || event.kind === "error" ? (
        <Alert variant="destructive" className="break-words">{event.text}</Alert>
      ) : (
        <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed">{event.text}</pre>
      ))}
      {event.value !== undefined && <JsonBlock value={event.value} />}
    </>
  );

  return (
    <Card className="gap-2 overflow-hidden py-2.5" aria-label={`${event.title}，第 ${event.line} 行`}>
      <CardHeader className="px-3 py-0">
        <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="min-w-0 break-words font-medium">{event.title}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            {event.collapsed && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                onClick={() => setContentOpen(prev => !prev)}
              >
                {contentOpen ? "收起内容" : "展开内容"}
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
              onClick={() => setJsonOpen(prev => !prev)}
            >
              {jsonOpen ? "收起 JSON" : "原始 JSON"}
            </Button>
            <span className="text-muted-foreground shrink-0 font-normal">第 {event.line} 行</span>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 overflow-hidden px-3 py-0">
        {event.warnings.map(warning => (
          <Alert key={warning} variant="warning" className="break-words">{warning}</Alert>
        ))}
        {event.collapsed ? (
          <Collapsible open={contentOpen} onOpenChange={setContentOpen}>
            <CollapsibleContent className="pt-1">{body}</CollapsibleContent>
          </Collapsible>
        ) : (
          body
        )}
        <Collapsible open={jsonOpen} onOpenChange={setJsonOpen}>
          <CollapsibleContent className="pt-1">
            <JsonBlock value={event.raw.event ?? event.raw} />
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  );
}
