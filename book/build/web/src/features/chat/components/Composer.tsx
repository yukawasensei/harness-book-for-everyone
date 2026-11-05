import { useState, useRef, useEffect, type KeyboardEvent, type FormEvent } from "react";
import { AlertCircle, ArrowUp, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  calculateComposerHeight,
  COMPOSER_MIN_HEIGHT,
  COMPOSER_MAX_HEIGHT,
} from "../lib/composer-height";

export function Composer({
  value,
  onChange,
  onSend,
  onAbort,
  placeholder = "描述你想拍的短片，例如题材、主角或一个画面…",
  running,
  sending,
  errorMessage,
  className,
}: {
  value: string;
  onChange: (val: string) => void;
  onSend: (text: string) => Promise<void> | void;
  onAbort?: () => void;
  placeholder?: string;
  running?: boolean;
  sending?: boolean;
  errorMessage?: string;
  className?: string;
}) {
  const isComposingRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // 输入框自适应高度：起始保持两行（约 56px），随内容增长，约 8 行（约 168px）后限制高度并开启内部滚动
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    // 重置变量以便 scrollHeight 反映真实内容
    el.style.setProperty("--composer-height", "auto");
    const { height, overflowY } = calculateComposerHeight(
      el.scrollHeight,
      COMPOSER_MIN_HEIGHT,
      COMPOSER_MAX_HEIGHT,
    );
    // 依据约束不写 inline style，动态高度通过 CSS 变量向样式系统传导
    el.style.setProperty("--composer-height", `${height}px`);
    el.style.overflowY = overflowY;
  }, [value]);

  async function handleSubmit(e?: FormEvent) {
    e?.preventDefault();
    const text = value.trim();
    if (!text || running || sending || submitting) return;
    setSubmitting(true);
    try {
      await onSend(text);
    } finally {
      setSubmitting(false);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // 中文输入法组字时按 Enter 不发送
    if (e.key === "Enter" && !e.shiftKey) {
      if (isComposingRef.current || e.nativeEvent.isComposing) {
        return;
      }
      e.preventDefault();
      void handleSubmit();
    }
  }

  const disabled = !!running || !!sending || submitting;

  return (
    <div className={cn("border-border/80 bg-background/95 border-t p-3 sm:p-4 backdrop-blur-xs space-y-2", className)}>
      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-1.5 text-xs text-destructive"
        >
          <AlertCircle className="size-3.5 shrink-0" />
          <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{errorMessage}</span>
        </div>
      )}

      <form onSubmit={e => void handleSubmit(e)}>
        {/* 聚焦只加强外框（通过 focus-within 样式控制），内嵌无边框文本框 */}
        <div className="rounded-xl border border-border bg-card focus-within:border-ring/70 focus-within:ring-1 focus-within:ring-ring/30 p-2.5 transition-colors duration-fast ease-fluid shadow-xs">
          <Textarea
            ref={textareaRef}
            value={value}
            onChange={e => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onCompositionStart={() => { isComposingRef.current = true; }}
            onCompositionEnd={() => { isComposingRef.current = false; }}
            placeholder={placeholder}
            maxLength={8000}
            disabled={disabled}
            rows={2}
            className="h-[var(--composer-height,3.5rem)] min-h-[3.5rem] max-h-[10.5rem] w-full resize-none border-0 bg-transparent p-1 text-sm shadow-none placeholder:text-muted-foreground/60 focus-visible:ring-0 focus-visible:outline-none"
          />

          <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/40 pt-1.5">
            <span className="text-muted-foreground/70 text-xs pl-1">
              {running ? "正在运行…" : "Enter 发送 · Shift+Enter 换行"}
            </span>
            <div className="flex items-center gap-1.5">
              {running && onAbort && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onAbort}
                  disabled={sending}
                  aria-label="在输入区中断运行"
                  className="h-7.5 text-xs border-destructive/40 text-destructive hover:bg-destructive/10"
                >
                  <Square className="size-3 fill-current" /> 中断
                </Button>
              )}
              <Button
                type="submit"
                size="sm"
                loading={sending || submitting}
                disabled={disabled || !value.trim()}
                className="h-7.5 px-3 text-xs font-medium rounded-lg"
              >
                <ArrowUp className="size-3.5" />
                <span>发送</span>
              </Button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
