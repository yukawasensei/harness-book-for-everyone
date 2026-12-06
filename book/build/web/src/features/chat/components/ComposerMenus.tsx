import { useImperativeHandle, useState, type Ref } from "react";
import { FileText, Sparkles } from "lucide-react";
import type { WorkspaceEntry } from "@server/protocol";
import { cn } from "@/lib/utils";
import {
  filterSkills,
  filterWorkspaceFiles,
  type SkillOption,
} from "../lib/composer-triggers";

export interface ComposerMenuHandle {
  handleKeyDown: (key: string) => boolean;
}

export function SkillPopupMenu({
  skills,
  query,
  activeId,
  onSelect,
  onDismiss,
  menuRef,
}: {
  skills: readonly SkillOption[];
  query: string;
  activeId?: string;
  onSelect: (skill: SkillOption) => void;
  onDismiss: () => void;
  menuRef?: Ref<ComposerMenuHandle>;
}) {
  const matches = filterSkills(skills, query);
  const [cursor, setCursor] = useState(0);
  const clamped = matches.length ? Math.min(cursor, matches.length - 1) : 0;

  useImperativeHandle(menuRef, () => ({
    handleKeyDown(key) {
      if (key === "Escape") {
        onDismiss();
        return true;
      }
      if (!matches.length) return false;
      if (key === "ArrowDown") {
        setCursor(i => (i + 1) % matches.length);
        return true;
      }
      if (key === "ArrowUp") {
        setCursor(i => (i - 1 + matches.length) % matches.length);
        return true;
      }
      if (key === "Enter" || key === "Tab") {
        const picked = matches[clamped];
        if (picked) onSelect(picked);
        return true;
      }
      return false;
    },
  }));

  return (
    <div
      role="listbox"
      aria-label="选择技能"
      className="bg-popover border-border shadow-popover absolute right-0 bottom-full left-0 z-popover mb-2 max-h-56 overflow-y-auto rounded-xl border p-1"
    >
      {matches.length === 0 ? (
        <div className="text-muted-foreground px-3 py-2 text-xs">没有匹配的技能</div>
      ) : (
        matches.map((skill, idx) => (
          <button
            key={skill.id}
            type="button"
            role="option"
            aria-selected={idx === clamped || skill.id === activeId}
            onMouseDown={event => {
              event.preventDefault();
              onSelect(skill);
            }}
            onMouseEnter={() => setCursor(idx)}
            className={cn(
              "flex w-full cursor-pointer items-start gap-2 rounded-lg px-2.5 py-2 text-left transition-colors duration-fast",
              idx === clamped ? "bg-accent text-foreground" : "text-foreground/85 hover:bg-accent/60",
            )}
          >
            <Sparkles className="text-muted-foreground mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="text-ui flex items-center gap-1.5 font-medium">
                <span>/{skill.id}</span>
                <span className="text-muted-foreground font-normal">{skill.title}</span>
              </span>
              {skill.summary ? (
                <span className="text-muted-foreground block truncate text-xs">
                  {skill.summary}
                </span>
              ) : null}
            </span>
          </button>
        ))
      )}
    </div>
  );
}

export function FileRefPopupMenu({
  entries,
  query,
  selectedPaths,
  onSelect,
  onDismiss,
  menuRef,
}: {
  entries: readonly WorkspaceEntry[];
  query: string;
  selectedPaths: readonly string[];
  onSelect: (path: string) => void;
  onDismiss: () => void;
  menuRef?: Ref<ComposerMenuHandle>;
}) {
  const matches = filterWorkspaceFiles(entries, query);
  const [cursor, setCursor] = useState(0);
  const clamped = matches.length ? Math.min(cursor, matches.length - 1) : 0;

  useImperativeHandle(menuRef, () => ({
    handleKeyDown(key) {
      if (key === "Escape") {
        onDismiss();
        return true;
      }
      if (!matches.length) return false;
      if (key === "ArrowDown") {
        setCursor(i => (i + 1) % matches.length);
        return true;
      }
      if (key === "ArrowUp") {
        setCursor(i => (i - 1 + matches.length) % matches.length);
        return true;
      }
      if (key === "Enter" || key === "Tab") {
        const picked = matches[clamped];
        if (picked) onSelect(picked);
        return true;
      }
      return false;
    },
  }));

  return (
    <div
      role="listbox"
      aria-label="引用工作区文件"
      className="bg-popover border-border shadow-popover absolute right-0 bottom-full left-0 z-popover mb-2 max-h-56 overflow-y-auto rounded-xl border p-1"
    >
      {matches.length === 0 ? (
        <div className="text-muted-foreground px-3 py-2 text-xs">工作区暂无匹配文件</div>
      ) : (
        matches.map((path, idx) => {
          const picked = selectedPaths.includes(path);
          return (
            <button
              key={path}
              type="button"
              role="option"
              aria-selected={idx === clamped || picked}
              onMouseDown={event => {
                event.preventDefault();
                onSelect(path);
              }}
              onMouseEnter={() => setCursor(idx)}
              className={cn(
                "flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors duration-fast",
                idx === clamped ? "bg-accent text-foreground" : "text-foreground/85 hover:bg-accent/60",
              )}
            >
              <FileText className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 truncate font-mono text-xs">{path}</span>
              {picked ? <span className="text-muted-foreground text-2xs">已选</span> : null}
            </button>
          );
        })
      )}
    </div>
  );
}
