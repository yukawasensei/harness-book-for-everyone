import { useState } from "react";
import { Wrench, CheckCircle2, AlertCircle, ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import { AgentOrb } from "@/components/common/AgentOrb";
import { cn } from "@/lib/utils";
import { formatToolArgs } from "../lib/format-tool-args.js";
import { TOOL_NAMES } from "../lib/tool-step-models.js";

export function ToolCallCard({
  name,
  label,
  status = "success",
  args,
  args_summary,
  error,
  result,
  className,
}: {
  name: string;
  label?: string;
  status?: "running" | "success" | "error" | "unknown";
  args?: unknown;
  args_summary?: string;
  error?: string;
  result?: unknown;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [techOpen, setTechOpen] = useState(false);
  const displayName = label || TOOL_NAMES[name] || name;

  const formatted = formatToolArgs(args ?? args_summary);
  const resultText = error || (typeof result === "string" ? result : result ? JSON.stringify(result, null, 2) : "");
  const hasDetails = formatted.lines.length > 0 || formatted.technical || resultText;

  return (
    <div className={cn("max-w-xl w-full", className)}>
      <Collapsible open={open} onOpenChange={setOpen} className="rounded-md border border-border/50 bg-muted/20 hover:bg-muted/35 transition-colors">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left transition-colors cursor-default min-h-[32px]"
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <Wrench className="size-3 text-muted-foreground/70 shrink-0" />
              <span className="text-ui font-mono text-foreground/90 truncate">{displayName}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {status === "running" && (
                <Badge variant="secondary" className="gap-1 px-1.5 py-0 text-xs">
                  <AgentOrb size={14} role="presentation" aria-label="" /> 执行中
                </Badge>
              )}
              {status === "success" && (
                <Badge variant="success" className="gap-1 px-1.5 py-0 text-xs">
                  <CheckCircle2 className="size-3" /> 成功
                </Badge>
              )}
              {status === "error" && (
                <Badge variant="destructive" className="gap-1 px-1.5 py-0 text-xs">
                  <AlertCircle className="size-3" /> 失败
                </Badge>
              )}
              {status === "unknown" && (
                <Badge variant="outline" className="px-1.5 py-0 text-xs">
                  未知
                </Badge>
              )}
              <ChevronDown
                className={cn(
                  "size-3 text-muted-foreground/60 transition-transform duration-moderate ease-fluid",
                  open && "rotate-180",
                )}
              />
            </div>
          </button>
        </CollapsibleTrigger>
        {hasDetails && (
          <CollapsibleContent>
            <div className="border-t border-border/40 px-2.5 py-2 text-xs space-y-2 bg-background/50">
              {(formatted.lines.length > 0 || formatted.technical) && (
                <div>
                  <span className="text-xs text-muted-foreground font-medium">参数摘要</span>
                  {formatted.lines.map(line => (
                    <div key={line.label} className="whitespace-pre-wrap break-all">
                      <span className="text-muted-foreground">{line.label}：</span>
                      {line.value}
                    </div>
                  ))}
                  {formatted.technical && (
                    <Collapsible open={techOpen} onOpenChange={setTechOpen} className="mt-1.5">
                      <CollapsibleTrigger asChild>
                        <button
                          type="button"
                          className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs transition-colors cursor-pointer select-none"
                        >
                          技术详情
                          <ChevronDown
                            className={cn(
                              "size-3 text-muted-foreground transition-transform duration-moderate ease-fluid",
                              techOpen && "rotate-180",
                            )}
                          />
                        </button>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <pre className="mt-1 max-h-32 overflow-x-auto rounded bg-muted/50 border border-border/30 p-2 font-mono text-2xs whitespace-pre-wrap break-all">
                          {formatted.technical}
                        </pre>
                      </CollapsibleContent>
                    </Collapsible>
                  )}
                </div>
              )}
              {resultText && (
                <div>
                  <span className="text-xs text-muted-foreground font-medium">
                    {status === "error" ? "失败原因" : "执行结果"}
                  </span>
                  <pre className={cn(
                    "mt-1 max-h-32 overflow-x-auto rounded border p-2 font-mono text-2xs whitespace-pre-wrap break-all",
                    status === "error" ? "bg-destructive/10 border-destructive/20 text-destructive" : "bg-muted/50 border-border/30 text-foreground",
                  )}>
                    {resultText}
                  </pre>
                </div>
              )}
            </div>
          </CollapsibleContent>
        )}
      </Collapsible>
    </div>
  );
}
