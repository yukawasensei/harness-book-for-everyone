import { useState } from "react";
import { Clapperboard } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { SendMessagePayload } from "../hooks/use-project-workspace";
import type { SkillOption } from "../lib/composer-triggers";
import { Composer } from "./Composer";

const SAMPLE_PROMPTS = [
  {
    title: "修表匠",
    desc: "修表匠在旧怀表里发现一张未寄出的车票，决定替陌生人走完那趟旅程。",
    prompt: "修表匠在旧怀表里发现一张未寄出的车票，决定替陌生人走完那趟旅程。",
  },
  {
    title: "停电便利店",
    desc: "停电的便利店里，夜班店员和一位声称来自明天的顾客核对收银条。",
    prompt: "停电的便利店里，夜班店员和一位声称来自明天的顾客核对收银条。",
  },
  {
    title: "退休气象员",
    desc: "退休气象员独自守着山顶观测站，在撤站前一天迎来了多年未见的大雪。",
    prompt: "退休气象员独自守着山顶观测站，在撤站前一天迎来了多年未见的大雪。",
  },
];

export function EmptyState({
  onSend,
  sending,
  skills,
  modelLabel,
  errorMessage,
  onSelectPrompt,
}: {
  onSend?: (payload: SendMessagePayload) => Promise<void> | void;
  sending?: boolean;
  skills?: readonly SkillOption[];
  modelLabel?: string;
  errorMessage?: string;
  onSelectPrompt?: (text: string) => void;
}) {
  const [text, setText] = useState("");

  function handleSelectSample(prompt: string) {
    setText(prompt);
    onSelectPrompt?.(prompt);
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center justify-center gap-6 px-4 py-8 text-center">
      <div className="space-y-2">
        <div className="bg-surface-2 border-hairline mx-auto flex size-12 items-center justify-center rounded-xl border text-foreground/80">
          <Clapperboard className="size-4" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          你想拍一部什么样的短片？
        </h1>
      </div>

      {onSend ? (
        <div className="w-full text-left">
          <Composer
            value={text}
            onChange={setText}
            onSend={async payload => {
              await onSend(payload);
              setText("");
            }}
            skills={skills}
            modelLabel={modelLabel}
            placeholder="描述你想拍的短片，输入 / 选择技能…"
            sending={sending}
            errorMessage={errorMessage}
            className="p-0 sm:p-0"
          />
        </div>
      ) : null}

      <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3">
        {SAMPLE_PROMPTS.map(sample => (
          <button
            key={sample.title}
            type="button"
            onClick={() => handleSelectSample(sample.prompt)}
            className="group cursor-pointer rounded-xl text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Card className="border-hairline bg-surface-2/60 hover:border-border hover:bg-surface-2 h-full rounded-xl transition-colors duration-fast">
              <CardContent className="flex flex-col gap-1 p-3">
                <span className="text-sm font-semibold text-foreground transition-colors">
                  {sample.title}
                </span>
                <p className="text-muted-foreground line-clamp-3 text-xs leading-relaxed">
                  {sample.desc}
                </p>
              </CardContent>
            </Card>
          </button>
        ))}
      </div>
    </div>
  );
}
