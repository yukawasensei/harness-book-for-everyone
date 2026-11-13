import { useState, useRef, useEffect, type KeyboardEvent, type FormEvent } from "react";
import { AlertCircle, ArrowUp, Square, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { fast, fastExit, moderate, moderateExit } from "@/lib/motion";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { RevisionContext } from "../lib/revision-context";
import { stageNames } from "@/features/artifacts";
import { cn } from "@/lib/utils";
import { calculateComposerHeight, COMPOSER_MIN_HEIGHT, COMPOSER_MAX_HEIGHT } from "../lib/composer-height";

export function Composer({
  value, onChange, onSend, onAbort, placeholder, revision, onClearRevision,
  modelLabel, running, sending, errorMessage, className,
}: {
  value: string; onChange: (val: string) => void; onSend: (text: string) => Promise<void> | void;
  onAbort?: () => void; placeholder?: string; revision?: RevisionContext | null;
  onClearRevision?: () => void; modelLabel?: string; running?: boolean; sending?: boolean;
  errorMessage?: string; className?: string;
}) {
  const submissionRef = useRef(false);
  const isComposingRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.setProperty("--composer-height", "auto");
    const { height, overflowY } = calculateComposerHeight(el.scrollHeight, COMPOSER_MIN_HEIGHT, COMPOSER_MAX_HEIGHT);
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
    if (e.key === "Enter" && !e.shiftKey) {
      if (isComposingRef.current || e.nativeEvent.isComposing) return;
      e.preventDefault();
      void handleSubmit();
    }
  }

  const disabled = !!running || !!sending || submitting;
  const canSend = !disabled && Boolean(value.trim() || revision?.diagnosis?.issueIds.length);

  return (
    <div className={cn("border-border/80 bg-background/95 border-t p-3 sm:p-3.5 backdrop-blur-xs space-y-2", className)}>
      {errorMessage && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-1.5 text-xs text-destructive">
          <AlertCircle className="size-3.5 shrink-0" />
          <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{errorMessage}</span>
        </div>
      )}

      <form onSubmit={e => void handleSubmit(e)}>
        <div className="rounded-xl border border-border/80 bg-card/60 backdrop-blur-sm focus-within:border-ring/70 focus-within:ring-2 focus-within:ring-ring/20 p-2.5 transition-all duration-fast ease-fluid">
          <AnimatePresence initial={false}>
            {revision && (
              <motion.div
                layout
                initial={{ opacity: 0, y: -4, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.96, transition: moderateExit }}
                transition={moderate}
                className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-muted/60 px-2.5 py-0.5 text-ui text-muted-foreground select-none"
                aria-label="修改上下文"
              >
                <span>
                  修改：{stageNames[revision.stage]} v{revision.version}
                  {revision.diagnosis?.issueIds.length ? ` · 诊断问题 ×${revision.diagnosis.issueIds.length}` : ""}
                </span>
                {!!revision.diagnosis?.issueIds.length && (
                  <button
                    type="button"
                    aria-label="移除诊断问题"
                    disabled={disabled}
                    onClick={onClearRevision}
                    className="inline-flex size-4 items-center justify-center rounded-full hover:bg-muted-foreground/20 hover:text-foreground transition-colors cursor-pointer"
                  >
                    <X className="size-3" />
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>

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

          <div className="mt-1 flex items-center justify-between gap-2 pt-0.5 min-h-[32px]">
            <div className="flex items-center min-w-0">
              {modelLabel && <span className="text-muted-foreground text-xs pl-1 truncate select-none">{modelLabel}</span>}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <AnimatePresence mode="wait" initial={false}>
                {running ? (
                  <motion.div key="stop-action" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: fastExit }} transition={fast} className="inline-flex">
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      onClick={onAbort}
                      disabled={sending || !onAbort}
                      aria-label="停止"
                      title="停止"
                      className="size-8 rounded-lg border-border/80 bg-background/80 text-foreground/80 hover:bg-muted hover:text-foreground active:scale-[0.96] transition-transform duration-fast cursor-pointer shrink-0"
                    >
                      <Square className="size-3.5 fill-current" />
                      <span className="sr-only">停止</span>
                    </Button>
                  </motion.div>
                ) : (
                  <motion.div key="send-action" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: fastExit }} transition={fast} className="inline-flex">
                    <Button
                      type="submit"
                      size="icon"
                      loading={sending || submitting}
                      variant={canSend ? "default" : "outline"}
                      disabled={disabled || !canSend}
                      aria-label="发送"
                      title="发送"
                      className={cn(
                        "size-8 rounded-lg active:scale-[0.96] transition-transform duration-fast shrink-0",
                        canSend ? "bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer" : "text-muted-foreground/40 border-border/40 bg-muted/30 cursor-not-allowed",
                      )}
                    >
                      <ArrowUp className="size-3.5" />
                      <span className="sr-only">发送</span>
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
