import { FileText, Sparkles, X } from "lucide-react";
import type { SkillOption } from "../lib/composer-triggers";

export function ComposerChips({
  skillId,
  activeSkill,
  refs,
  disabled,
  onClearSkill,
  onRemoveRef,
}: {
  skillId?: string;
  activeSkill?: SkillOption;
  refs: readonly string[];
  disabled: boolean;
  onClearSkill: () => void;
  onRemoveRef: (path: string) => void;
}) {
  if (!skillId && refs.length === 0) return null;
  return (
    <div className="mb-2 flex flex-wrap items-center gap-1.5">
      {skillId ? (
        <span className="bg-surface-2 border-hairline inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs text-foreground">
          <Sparkles className="text-muted-foreground size-3 shrink-0" aria-hidden />
          <span>{activeSkill ? `${activeSkill.title} (/${skillId})` : `/${skillId}`}</span>
          <button
            type="button"
            aria-label="移除技能"
            disabled={disabled}
            onClick={onClearSkill}
            className="text-muted-foreground hover:text-foreground cursor-pointer rounded p-0.5"
          >
            <X className="size-3" />
          </button>
        </span>
      ) : null}
      {refs.map(path => (
        <span
          key={path}
          className="bg-surface-2 border-hairline inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs text-foreground"
        >
          <FileText className="text-muted-foreground size-3 shrink-0" aria-hidden />
          <span className="max-w-44 truncate">{path}</span>
          <button
            type="button"
            aria-label={`移除引用 ${path}`}
            disabled={disabled}
            onClick={() => onRemoveRef(path)}
            className="text-muted-foreground hover:text-foreground cursor-pointer rounded p-0.5"
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
    </div>
  );
}
