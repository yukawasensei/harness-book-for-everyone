import { useEffect, useState } from "react";
import { Compass } from "lucide-react";
import type { DirectionSelection } from "../../../../../src/contracts/directions.js";
import type { DirectionDecision } from "../../../../../src/project/directions.js";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { endpoints } from "@/lib/api";
import { cn } from "@/lib/utils";
import { DirectionOptionItem, type DirectionOption } from "./DirectionOptionItem";
import { buildDirectionSelection, getDirectionStatus } from "../lib/direction-status";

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

  async function submit(skip: boolean) {
    if (disabled || submitting) return;
    setError("");
    setSubmitting(true);
    try {
      const payload = buildDirectionSelection({ selectedId, note, skip });
      if (onSelect) {
        await onSelect(payload);
      } else if (projectId) {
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

  return (
    <Card className={cn("border-border bg-card max-w-2xl w-full shadow-xs", className)}>
      <CardContent className="space-y-3.5 p-4">
        <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <Compass className="size-4 shrink-0 text-foreground" />
            <span className="text-sm font-semibold text-foreground truncate">
              故事方向{version !== undefined ? ` v${version}` : ""}
            </span>
          </div>
          <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
        </div>

        {selection?.note && (
          <div className="text-muted-foreground bg-muted/40 border border-border/40 rounded-md p-2.5 text-xs whitespace-pre-wrap leading-relaxed">
            补充意见：{selection.note}
          </div>
        )}

        {options && options.length > 0 && (
          <div className="space-y-2.5" role={isReadOnly ? undefined : "radiogroup"} aria-label="故事方向选项">
            {options.map(option => (
              <DirectionOptionItem
                key={option.option_id}
                option={option}
                selected={selectedId === option.option_id}
                readOnly={isReadOnly}
                isChosen={selection?.selected_option_id === option.option_id}
                onSelect={() => setSelectedId(option.option_id)}
              />
            ))}
          </div>
        )}

        {error && (
          <p className="text-destructive text-xs" role="alert">{error}</p>
        )}

        {!isReadOnly && (
          <div className="space-y-3 pt-1 border-t border-border/40">
            <Input
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="补充意见（可选）"
              maxLength={1000}
              disabled={disabled || submitting}
              className="text-xs h-8"
              aria-label="补充意见"
            />
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled || submitting}
                onClick={() => submit(true)}
                className="h-8 text-xs font-medium"
              >
                跳过，直接写故事
              </Button>
              <Button
                type="button"
                size="sm"
                variant="default"
                disabled={!selectedId || disabled || submitting}
                loading={submitting}
                onClick={() => submit(false)}
                className="h-8 text-xs font-medium"
              >
                按此方向写故事
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
