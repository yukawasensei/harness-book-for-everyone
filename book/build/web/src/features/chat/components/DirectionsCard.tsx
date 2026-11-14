import { useEffect, useRef, useState } from "react";
import { ChevronDown, Compass } from "lucide-react";
import type { DirectionSelection } from "../../../../../src/contracts/directions.js";
import type { DirectionDecision } from "../../../../../src/project/directions.js";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { endpoints } from "@/lib/api";
import { cn } from "@/lib/utils";
import { DirectionOptionItem, type DirectionOption } from "./DirectionOptionItem";
import { buildDirectionSelection, getDirectionStatus } from "../lib/direction-status";

function decisionSummary(selection: DirectionDecision, options?: DirectionOption[]): string {
  if (selection.skipped) return "已跳过方向选择";
  const id = selection.selected_option_id;
  if (!id) return "已选方向";
  const title = options?.find(o => o.option_id === id)?.title;
  if (!title) return `方向 ${id}`;
  const formattedTitle = title.startsWith("《") && title.endsWith("》") ? title : `《${title}》`;
  return `方向 ${id}${formattedTitle}`;
}

export function DirectionsCard({
  version,
  options: optionsProp,
  selection: selectionProp,
  isReplaced = false,
  projectId,
  threadId,
  disabled = false,
  onSelect,
  className,
}: {
  version?: number;
  options?: DirectionOption[];
  selection?: DirectionDecision | null;
  isReplaced?: boolean;
  projectId?: string;
  threadId?: string;
  disabled?: boolean;
  onSelect?: (selection: DirectionSelection) => Promise<void> | void;
  className?: string;
}) {
  const [options, setOptions] = useState<DirectionOption[] | undefined>(optionsProp);
  const [selection, setSelection] = useState<DirectionDecision | null | undefined>(selectionProp);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [summaryOpen, setSummaryOpen] = useState(false);
  const radioRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => { setOptions(optionsProp); }, [optionsProp]);
  useEffect(() => { setSelection(selectionProp); }, [selectionProp]);

  useEffect(() => {
    if (optionsProp !== undefined || !projectId) return;
    const controller = new AbortController();
    void endpoints.projects.directions.get(projectId, controller.signal)
      .then(state => {
        if (controller.signal.aborted) return;
        setOptions(state.direction_set?.options);
        if (selectionProp === undefined) setSelection(state.selection);
      })
      .catch(() => {
        if (!controller.signal.aborted) setOptions(undefined);
      });
    return () => controller.abort();
  }, [optionsProp, selectionProp, projectId]);

  const statusInfo = getDirectionStatus({ selection, isReplaced });
  const isReadOnly = statusInfo.readOnly;
  const hasDecision = Boolean(selection?.skipped || selection?.selected_option_id);

  async function submit(skip: boolean) {
    if (disabled || submitting) return;
    setError("");
    setSubmitting(true);
    try {
      const payload = buildDirectionSelection({ selectedId, note, skip });
      if (onSelect) await onSelect(payload);
      else if (projectId) {
        await endpoints.projects.directions.select(projectId, payload);
        await endpoints.projects.run(projectId, "story", { thread_id: threadId });
      }
      setSelection({
        direction_set: version ?? null,
        ...(skip ? { skipped: true } : { selected_option_id: selectedId ?? undefined }),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "提交失败");
    } finally {
      setSubmitting(false);
    }
  }

  const tabbableId = selectedId ?? options?.[0]?.option_id ?? null;

  function navigateOption(currentIndex: number, delta: 1 | -1) {
    if (!options?.length) return;
    const nextIndex = (currentIndex + delta + options.length) % options.length;
    const nextOption = options[nextIndex];
    if (!nextOption) return;
    setSelectedId(nextOption.option_id);
    radioRefs.current[nextOption.option_id]?.focus();
  }

  const optionsList = options && options.length > 0 && (
    <div className="space-y-2.5" role={isReadOnly ? undefined : "radiogroup"} aria-label="故事方向选项">
      {options.map((option, index) => (
        <DirectionOptionItem
          key={option.option_id}
          option={option}
          selected={selectedId === option.option_id}
          readOnly={isReadOnly}
          isChosen={selection?.selected_option_id === option.option_id}
          tabIndex={option.option_id === tabbableId ? 0 : -1}
          radioRef={el => { radioRefs.current[option.option_id] = el; }}
          onSelect={() => setSelectedId(option.option_id)}
          onNavigate={delta => navigateOption(index, delta)}
        />
      ))}
    </div>
  );

  if (hasDecision && selection) {
    return (
      <div className={cn("w-full max-w-2xl", className)}>
        <Collapsible open={summaryOpen} onOpenChange={setSummaryOpen}>
          <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-ui text-muted-foreground transition-colors hover:bg-muted/30">
            <CollapsibleTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-2 text-left cursor-pointer select-none"
                aria-expanded={summaryOpen}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Compass className="size-3.5 shrink-0 text-muted-foreground/70" />
                  <span className="truncate text-foreground/90 font-medium text-ui">
                    {decisionSummary(selection, options)}
                  </span>
                </div>
                <ChevronDown
                  className={cn(
                    "size-3.5 text-muted-foreground/60 shrink-0 transition-transform duration-moderate ease-fluid",
                    summaryOpen && "rotate-180",
                  )}
                />
              </button>
            </CollapsibleTrigger>
          </div>
          <CollapsibleContent>
            <div className="mt-2 space-y-2.5 rounded-lg border border-border/60 bg-card p-3 text-xs">
              <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
              {selection.note && (
                <div className="text-muted-foreground bg-muted/40 rounded-md p-2.5 text-xs whitespace-pre-wrap leading-relaxed">
                  补充意见：{selection.note}
                </div>
              )}
              {optionsList}
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>
    );
  }

  return (
    <Card className={cn("border-border bg-card max-w-2xl w-full", className)}>
      <CardContent className="space-y-3 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Compass className="size-4 shrink-0 text-foreground" />
            <span className="text-ui font-semibold text-foreground truncate">
              故事方向{version !== undefined ? ` v${version}` : ""}
            </span>
          </div>
          <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
        </div>
        {optionsList}
        {error && <p className="text-destructive text-xs" role="alert">{error}</p>}
        {!isReadOnly && (
          <div className="space-y-2.5 pt-1">
            <Input value={note} onChange={e => setNote(e.target.value)} placeholder="补充意见（可选）"
              maxLength={1000} disabled={disabled || submitting} className="text-xs h-8" aria-label="补充意见" />
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button type="button" size="sm" variant="outline" disabled={disabled || submitting} onClick={() => submit(true)}
                className="h-8 text-ui font-medium active:scale-[0.96] transition-transform duration-fast">
                跳过，直接写故事
              </Button>
              <Button type="button" size="sm" variant="default" disabled={!selectedId || disabled || submitting}
                loading={submitting} onClick={() => submit(false)}
                className="h-8 text-ui font-medium active:scale-[0.96] transition-transform duration-fast">
                按此方向写故事
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
