import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { AlertCircle, ArrowUp, AtSign, Sparkles, Square } from "lucide-react";
import type { WorkspaceEntry } from "@server/protocol";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { SendMessagePayload } from "../hooks/use-project-workspace";
import { calculateComposerHeight, COMPOSER_MAX_HEIGHT, COMPOSER_MIN_HEIGHT } from "../lib/composer-height";
import { matchComposerTrigger, type SkillOption, type TriggerMatch } from "../lib/composer-triggers";
import { ComposerChips } from "./ComposerChips";
import { FileRefPopupMenu, SkillPopupMenu, type ComposerMenuHandle } from "./ComposerMenus";

export function Composer({
  value, onChange, onSend, onAbort, placeholder, skills = [], files = [],
  modelLabel, running, sending, stopping, errorMessage, dock, className,
}: {
  value: string;
  onChange: (val: string) => void;
  onSend: (payload: SendMessagePayload) => Promise<void> | void;
  onAbort?: () => void;
  placeholder?: string;
  skills?: readonly SkillOption[];
  files?: readonly WorkspaceEntry[];
  modelLabel?: string;
  running?: boolean;
  sending?: boolean;
  stopping?: boolean;
  errorMessage?: string;
  dock?: ReactNode;
  className?: string;
}) {
  const submissionRef = useRef(false);
  const isComposingRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const menuRef = useRef<ComposerMenuHandle | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [skillId, setSkillId] = useState<string | undefined>();
  const [refs, setRefs] = useState<string[]>([]);
  const [trigger, setTrigger] = useState<TriggerMatch | null>(null);
  const [manualMenu, setManualMenu] = useState<"slash" | "at" | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.setProperty("--composer-height", "auto");
    const { height, overflowY } = calculateComposerHeight(el.scrollHeight, COMPOSER_MIN_HEIGHT, COMPOSER_MAX_HEIGHT);
    el.style.setProperty("--composer-height", `${height}px`);
    el.style.overflowY = overflowY;
  }, [value]);

  const activeSkill = skills.find(s => s.id === skillId);
  const hasFileChoices = files.some(entry => entry.kind === "file" && !entry.path.startsWith(".reelloom/"));
  const activeMenu = trigger?.kind ?? manualMenu;

  function syncTrigger(el: HTMLTextAreaElement) {
    const caret = el.selectionStart ?? el.value.length;
    if (el.selectionEnd !== caret) { setTrigger(null); return; }
    const next = matchComposerTrigger(el.value.slice(0, caret), caret);
    if ((next?.kind === "slash" && !skills.length) || (next?.kind === "at" && !hasFileChoices)) {
      setTrigger(null);
      return;
    }
    setTrigger(next);
    if (next) setManualMenu(null);
  }

  function applyTriggerRemoval() {
    if (!trigger) return;
    onChange(value.slice(0, trigger.start) + value.slice(trigger.end));
    setTrigger(null);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(trigger.start, trigger.start);
    });
  }

  function handleSelectSkill(skill: SkillOption) {
    setSkillId(skill.id);
    setManualMenu(null);
    if (trigger?.kind === "slash") applyTriggerRemoval();
    else textareaRef.current?.focus();
  }

  function handleSelectFile(path: string) {
    setRefs(prev => (prev.includes(path) ? prev : [...prev, path]));
    setManualMenu(null);
    if (trigger?.kind === "at") applyTriggerRemoval();
    else textareaRef.current?.focus();
  }

  async function handleSubmit(e?: FormEvent) {
    e?.preventDefault();
    const text = value.trim();
    if (!text || running || sending || submissionRef.current) return;
    submissionRef.current = true;
    setSubmitting(true);
    try {
      await onSend({ text, skillId, refs: refs.length ? refs : undefined });
      onChange("");
      setSkillId(undefined);
      setRefs([]);
      setTrigger(null);
      setManualMenu(null);
    } finally {
      submissionRef.current = false;
      setSubmitting(false);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (activeMenu && menuRef.current?.handleKeyDown(e.key)) {
      e.preventDefault();
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      if (isComposingRef.current || e.nativeEvent.isComposing) return;
      e.preventDefault();
      void handleSubmit();
    }
  }

  const disabled = !!running || !!sending || submitting;
  const canSend = !disabled && Boolean(value.trim());

  return (
    <div className={cn("shrink-0 space-y-2 p-3 sm:p-3.5", dock && "pt-0 sm:pt-0", className)}>
      {errorMessage ? (
        <div role="alert" className="border-error-border bg-error-subtle text-error-text flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs">
          <AlertCircle className="size-3.5 shrink-0" />
          <span className="min-w-0 flex-1 break-words whitespace-pre-wrap">{errorMessage}</span>
        </div>
      ) : null}
      <div className="relative">
        {!disabled && activeMenu === "slash" && skills.length > 0 ? (
          <SkillPopupMenu menuRef={menuRef} skills={skills} query={trigger?.kind === "slash" ? trigger.query : ""}
            activeId={skillId} onSelect={handleSelectSkill} onDismiss={() => { setTrigger(null); setManualMenu(null); }} />
        ) : null}
        {!disabled && activeMenu === "at" && hasFileChoices ? (
          <FileRefPopupMenu menuRef={menuRef} entries={files} query={trigger?.kind === "at" ? trigger.query : ""}
            selectedPaths={refs} onSelect={handleSelectFile} onDismiss={() => { setTrigger(null); setManualMenu(null); }} />
        ) : null}
        {dock ? <div className="mx-3.5 -mb-px flex flex-col">{dock}</div> : null}
        <form onSubmit={e => void handleSubmit(e)}>
          <div
            className={cn(
              "relative z-10 rounded-xl border p-2.5 transition-[border-color,box-shadow,background-color] duration-fast ease-fluid",
              disabled
                ? "border-border/80 bg-surface-2 shadow-none focus-within:border-ring/70"
                : "border-border bg-surface-3 shadow-card focus-within:border-ring/70 focus-within:shadow-popover",
            )}
          >
          <ComposerChips skillId={skillId} activeSkill={activeSkill} refs={refs} disabled={disabled}
            onClearSkill={() => setSkillId(undefined)} onRemoveRef={path => setRefs(prev => prev.filter(p => p !== path))} />
          <Textarea
            ref={textareaRef} value={value}
            onChange={e => { onChange(e.target.value); syncTrigger(e.target); }}
            onClick={e => syncTrigger(e.currentTarget)} onKeyUp={e => syncTrigger(e.currentTarget)}
            onKeyDown={handleKeyDown}
            onCompositionStart={() => { isComposingRef.current = true; }}
            onCompositionEnd={() => { isComposingRef.current = false; }}
            placeholder={placeholder ?? "描述你的想法…"} maxLength={8000} disabled={disabled} rows={2}
            className="h-[var(--composer-height,3.5rem)] min-h-[3.5rem] max-h-[10.5rem] w-full resize-none border-0 bg-transparent p-1 text-sm shadow-none placeholder:text-muted-foreground focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline-none"
          />
          <div className="mt-1 flex min-h-8 items-center justify-between gap-2 pt-0.5">
            <div className="flex min-w-0 items-center gap-1">
              {skills.length > 0 ? (
                <Button type="button" variant="ghost" size="sm" disabled={disabled} aria-label="选择技能"
                  onClick={() => { setTrigger(null); setManualMenu(m => (m === "slash" ? null : "slash")); }}
                  className="text-muted-foreground hover:text-foreground h-7 gap-1 px-2 text-xs">
                  <Sparkles className="size-3.5" /><span>技能</span>
                </Button>
              ) : null}
              {hasFileChoices ? (
                <Button type="button" variant="ghost" size="sm" disabled={disabled} aria-label="引用文件"
                  onClick={() => { setTrigger(null); setManualMenu(m => (m === "at" ? null : "at")); }}
                  className="text-muted-foreground hover:text-foreground h-7 gap-1 px-2 text-xs">
                  <AtSign className="size-3.5" /><span>文件</span>
                </Button>
              ) : null}
              {modelLabel ? <span className="text-muted-foreground truncate pl-1 text-xs select-none">{modelLabel}</span> : null}
            </div>
            {running ? (
              <Button type="button" size="sm" variant="outline" onClick={onAbort} disabled={Boolean(stopping) || !onAbort}
                aria-label="停止" title="停止" className="border-border bg-surface-1 hover:bg-accent h-8 shrink-0 cursor-pointer gap-1.5 rounded-lg px-2.5 text-ui active:scale-[0.96]">
                <Square className="size-3 fill-current" /><span>{stopping ? "停止中" : "停止"}</span>
              </Button>
            ) : (
              <Button type="submit" size="icon" loading={sending || submitting} variant={canSend ? "default" : "outline"}
                disabled={disabled || !canSend} aria-label="发送" title="发送"
                className={cn("size-8 shrink-0 rounded-lg active:scale-[0.96]",
                  canSend ? "bg-primary text-primary-foreground hover:bg-primary-hover cursor-pointer" : "text-muted-foreground/40 border-border/40 bg-surface-2 cursor-not-allowed")}>
                <ArrowUp className="size-3.5" /><span className="sr-only">发送</span>
              </Button>
            )}
          </div>
          </div>
        </form>
      </div>
    </div>
  );
}
