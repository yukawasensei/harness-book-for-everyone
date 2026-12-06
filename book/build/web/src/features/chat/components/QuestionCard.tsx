import { useEffect, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PendingQuestionCard } from "../lib/aggregate-timeline";
import { resolveQuestionShortcutIndex } from "../lib/question-keyboard";
import { ComposerDock } from "./ComposerDock";

export function QuestionAnsweredLine({
  questionId,
  prompt,
  optionLabel,
  superseded,
}: {
  questionId: string;
  prompt: string;
  optionLabel?: string;
  superseded?: boolean;
}) {
  const summary = superseded
    ? `旧提问已由新提问替代：${prompt}`
    : `${prompt} · 已选：${optionLabel ?? ""}`;

  return (
    <div
      data-answered-question={questionId}
      className="bg-surface-2 border-hairline text-muted-foreground flex max-w-2xl items-center gap-2 rounded-lg border px-3 py-1.5 text-xs"
    >
      <CheckCircle2 className="text-adopted-text size-3.5 shrink-0" aria-hidden />
      <span className="min-w-0 truncate" title={summary}>
        {summary}
      </span>
    </div>
  );
}

export function QuestionCard({
  question,
  busy = false,
  onAnswer,
}: {
  question: PendingQuestionCard;
  busy?: boolean;
  onAnswer: (questionId: string, optionId: string) => Promise<void> | void;
}) {
  const [selectedId, setSelectedId] = useState("");
  const prevQuestionIdRef = useRef(question.id);
  if (prevQuestionIdRef.current !== question.id) {
    prevQuestionIdRef.current = question.id;
    if (selectedId) setSelectedId("");
  }

  const selectedOption = question.options.find(opt => opt.id === selectedId);
  const optionsRef = useRef(question.options);
  optionsRef.current = question.options;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const onAnswerRef = useRef(onAnswer);
  onAnswerRef.current = onAnswer;

  useEffect(() => {
    if (busy) return;
    function handleKeyDown(event: KeyboardEvent) {
      const idx = resolveQuestionShortcutIndex(event, optionsRef.current.length);
      if (idx !== null) {
        const option = optionsRef.current[idx];
        if (!option) return;
        event.preventDefault();
        setSelectedId(option.id);
        return;
      }
      if (
        event.key === "Enter" &&
        !event.shiftKey &&
        !event.isComposing &&
        selectedIdRef.current &&
        !(
          event.target instanceof HTMLElement &&
          (event.target.isContentEditable ||
            event.target.closest('input, textarea, select, button, [role="dialog"], [role="menu"]'))
        )
      ) {
        event.preventDefault();
        void onAnswerRef.current(question.id, selectedIdRef.current);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [busy, question.id]);

  return (
    <ComposerDock
      label="需要你的选择"
      headerMeta="按数字键 1-4 快选"
      collapsedSummary={selectedOption ? `${question.prompt} · ${selectedOption.label}` : question.prompt}
      resetKey={question.id}
      busy={busy}
      footer={
        <Button
          type="button"
          size="sm"
          loading={busy}
          disabled={busy || !selectedOption}
          className={cn(
            !busy &&
              "disabled:border-border/80 disabled:bg-muted disabled:text-muted-foreground/60 disabled:border disabled:opacity-100 disabled:shadow-none",
          )}
          onClick={() => {
            if (selectedOption) void onAnswer(question.id, selectedOption.id);
          }}
        >
          确认选择
        </Button>
      }
    >
      <div className="space-y-2.5" data-question-card={question.id}>
        <p className="text-sm leading-snug font-medium text-foreground">{question.prompt}</p>
        <ul className="space-y-1.5">
          {question.options.map((option, index) => {
            const selected = option.id === selectedId;
            const shortcut = index < 9 ? String(index + 1) : undefined;
            return (
              <li key={option.id}>
                <button
                  type="button"
                  disabled={busy}
                  aria-pressed={selected}
                  aria-keyshortcuts={shortcut}
                  onClick={() => setSelectedId(option.id)}
                  className={cn(
                    "group/opt flex w-full cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors duration-fast",
                    selected
                      ? "bg-surface-2 border-foreground/25 text-foreground"
                      : "bg-surface-2/50 hover:bg-surface-2 border-transparent text-foreground",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "mt-1 flex size-3.5 shrink-0 items-center justify-center rounded-full border transition-colors duration-fast",
                      selected ? "border-foreground bg-foreground" : "border-muted-foreground/50",
                    )}
                  >
                    {selected ? <span className="bg-surface-3 size-1.5 rounded-full" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="text-ui block font-medium">{option.label}</span>
                    {option.description ? (
                      <span className="text-muted-foreground mt-0.5 block text-xs leading-relaxed">
                        {option.description}
                      </span>
                    ) : null}
                  </span>
                  {shortcut ? (
                    <kbd
                      aria-hidden
                      className={cn(
                        "mt-0.5 grid size-5 shrink-0 place-items-center rounded border font-mono text-2xs tabular-nums",
                        selected
                          ? "bg-foreground text-background border-foreground"
                          : "bg-surface-1 border-border text-muted-foreground",
                      )}
                    >
                      {shortcut}
                    </kbd>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </ComposerDock>
  );
}
