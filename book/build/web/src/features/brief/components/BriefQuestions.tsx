import { useState } from "react";
import type { Brief } from "@contracts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  answeredOption,
  isQuestionAnswered,
} from "../lib/draft-answer";

export type BriefQuestion = {
  question: string;
  options: readonly string[];
  recommended_index: number;
};

/** 起草关键问题：选一项后采用，写入 must_include（来源 user）。 */
export function BriefQuestions({
  questions,
  brief,
  disabled,
  adopting,
  onAdopt,
}: {
  questions: readonly BriefQuestion[];
  brief: Brief | null;
  disabled?: boolean;
  adopting?: boolean;
  onAdopt: (question: string, answer: string) => void;
}) {
  const [picks, setPicks] = useState<Record<number, number>>({});

  if (!questions.length) return null;

  return (
    <div className="space-y-3 px-3 pt-3" aria-label="起草关键问题">
      {questions.map((item, index) => {
        const done = isQuestionAnswered(brief, item.question);
        const chosen = answeredOption(brief, item.question);
        if (done) {
          return (
            <div
              key={item.question}
              className="bg-muted/30 rounded-lg px-3 py-2 text-xs"
            >
              <p className="text-muted-foreground truncate">{item.question}</p>
              <p className="text-foreground mt-1 font-medium">{chosen}</p>
            </div>
          );
        }
        const pick = picks[index] ?? item.recommended_index;
        return (
          <div
            key={item.question}
            className="bg-muted/15 border border-border/60 space-y-2 rounded-lg p-3"
          >
            <p className="text-ui font-semibold text-foreground">{item.question}</p>
            <div className="space-y-1.5" role="radiogroup" aria-label={item.question}>
              {item.options.map((option, optionIndex) => {
                const selected = pick === optionIndex;
                const recommended = optionIndex === item.recommended_index;
                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={disabled || adopting}
                    onClick={() => setPicks(curr => ({ ...curr, [index]: optionIndex }))}
                    className={cn(
                      "border-border/70 flex w-full items-start gap-2 rounded-md border px-2.5 py-1.5 text-left text-sm transition-colors duration-fast ease-fluid cursor-pointer",
                      selected ? "border-primary/50 bg-accent/40 ring-1 ring-primary/40" : "hover:bg-muted/40",
                      (disabled || adopting) && "opacity-60 cursor-not-allowed",
                    )}
                  >
                    <span className="min-w-0 flex-1">{option}</span>
                    {recommended && (
                      <Badge variant="secondary" className="text-xs shrink-0 font-normal">推荐</Badge>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="h-7.5 text-ui font-medium"
                disabled={disabled || adopting || pick < 0 || pick >= item.options.length}
                loading={adopting}
                onClick={() => onAdopt(item.question, item.options[pick]!)}
              >
                采用
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
