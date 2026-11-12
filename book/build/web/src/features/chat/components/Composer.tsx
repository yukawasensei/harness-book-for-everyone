import { useState, useRef, useEffect, type KeyboardEvent, type FormEvent } from "react";
import { AlertCircle, ArrowUp, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { RevisionContext } from "../lib/revision-context";
import { stageNames } from "@/features/artifacts";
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
  placeholder,
  revision,
  onClearRevision,
  modelLabel,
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
  revision?: RevisionContext | null;
  onClearRevision?: () => void;
  modelLabel?: string;
  running?: boolean;
  sending?: boolean;
  errorMessage?: string;
  className?: string;
}) {
  const submissionRef = useRef(false);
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
    if ((!text && !revision?.diagnosis?.issueIds.length) || running || sending || submissionRef.current) return;
    submissionRef.current = true;
    setSubmitting(true);
    try {
      await onSend(text);
    } finally {
      submissionRef.current = false;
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
    <div className={cn("border-border/80 bg-background/95 border-t p-3 sm:p-3.5 backdrop-blur-xs space-y-2", className)}>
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
        <div className="rounded-xl border border-border bg-card focus-within:border-ring/70 focus-within:ring-1 focus-within:ring-ring/30 p-2.5 transition-colors duration-fast ease-fluid">
          {revision && (
            <div className="mb-2 flex items-center gap-1 text-xs text-muted-foreground" aria-label="修改上下文">
              <span>修改：{stageNames[revision.stage]} v{revision.version}{revision.diagnosis?.issueIds.length ? ` · 诊断问题 ×${revision.diagnosis.issueIds.length}` : ""}</span>
              {!!revision.diagnosis?.issueIds.length && <Button type="button" variant="ghost" size="icon" className="size-5" aria-label="移除诊断问题" disabled={disabled} onClick={onClearRevision}>
                <X className="size-3" />
              </Button>}
            </div>
          )}
          <Textarea
            ref={textareaRef}
            value={value}
            onChange={e => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onCompositionStart={() => { isComposingRef.current = true; }}
            onCompositionEnd={() => { isComposingRef.current = false; }}
            placeholder={placeholder ?? (revision ? "说说修改意见…" : "描述你的想法…")}
            maxLength={8000}
            disabled={disabled}
            rows={2}
            className="h-[var(--composer-height,3.5rem)] min-h-[3.5rem] max-h-[10.5rem] w-full resize-none border-0 bg-transparent p-1 text-sm shadow-none placeholder:text-muted-foreground focus-visible:ring-0 focus-visible:outline-none"
          />

          <div className="mt-1 flex items-center justify-between gap-2 pt-0.5">
            <span className="text-muted-foreground text-xs pl-1">{modelLabel}</span>
            <div className="flex items-center gap-1.5">
              {running ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onAbort}
                  disabled={sending || !onAbort}
                  aria-label="停止运行"
                  className="h-7.5 text-ui border-destructive/40 text-destructive hover:bg-destructive/10"
                >
                  <Square className="size-3 fill-current" /><span>停止</span>
                </Button>
              ) : (
              <Button
                type="submit"
                size="sm"
                loading={sending || submitting}
                variant="outline"
                disabled={disabled || (!value.trim() && !revision?.diagnosis?.issueIds.length)}
                className="h-7.5 px-3 text-ui font-medium rounded-lg"
              >
                <ArrowUp className="size-3.5" />
                <span>发送</span>
              </Button>
              )}
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
