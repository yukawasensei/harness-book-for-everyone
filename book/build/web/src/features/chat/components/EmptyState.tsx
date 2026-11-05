import { useState } from "react";
import { Clapperboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  errorMessage,
  onSelectPrompt,
  onOpenBrief,
}: {
  onSend?: (text: string) => Promise<void> | void;
  sending?: boolean;
  errorMessage?: string;
  onSelectPrompt?: (text: string) => void;
  /** 次要入口：先创建空项目并打开工作台「项目简报」。 */
  onOpenBrief?: () => Promise<void> | void;
}) {
  const [text, setText] = useState("");

  function handleSelectSample(prompt: string) {
    setText(prompt);
    onSelectPrompt?.(prompt);
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center justify-center gap-6 px-4 py-8 text-center">
      <div className="space-y-2.5">
        <div className="mx-auto flex size-12 items-center justify-center rounded-xl border border-border/70 bg-card/70 shadow-xs">
          <Clapperboard className="size-6 text-foreground/80" />
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          你想拍一部什么样的短片？
        </h1>
        <p className="text-muted-foreground text-xs sm:text-sm">
          说一句想法，织影按「故事 → 剧本 → 设定集 → 分镜板」逐道交稿，每一步等你确认签字。
        </p>
        {onOpenBrief && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={sending}
            className="text-muted-foreground"
            onClick={() => { void onOpenBrief(); }}
          >
            先填写项目简报
          </Button>
        )}
      </div>

      {onSend && (
        <div className="w-full text-left">
          <Composer
            value={text}
            onChange={setText}
            onSend={async (content) => {
              await onSend(content);
              setText("");
            }}
            placeholder="描述你想拍的短片，例如题材、主角或一个画面…"
            sending={sending}
            errorMessage={errorMessage}
            className="rounded-xl border border-border/80 bg-card p-3 shadow-xs"
          />
        </div>
      )}

      <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3">
        {SAMPLE_PROMPTS.map(sample => (
          <button
            key={sample.title}
            type="button"
            onClick={() => handleSelectSample(sample.prompt)}
            className="group text-left focus-visible:outline-none"
          >
            <Card className="hover:border-border hover:bg-accent/40 border-border/70 bg-card/60 h-full rounded-xl transition-all shadow-xs">
              <CardContent className="flex flex-col gap-1.5 p-3.5">
                <span className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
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

      <p className="text-muted-foreground/70 text-xs leading-relaxed max-w-lg">
        输入框支持直接描述题材、主角设定或开场画面；也可点击上方卡片快速载入示例。
      </p>
    </div>
  );
}
