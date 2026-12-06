import { cn } from "@/lib/utils";
import type { ParsedBibleEntry } from "../lib/markdown-domain.js";
import { BibleRoleContext } from "./BibleRoleContext";

const wrap = "min-w-0 max-w-full break-words";

export function BibleEntryPreview({ parsed }: { parsed: ParsedBibleEntry }) {
  const { entry, kind } = parsed;
  const kindLabel = kind === "character" ? "角色小传" : kind === "prop" ? "关键道具" : "关键地点";
  const description = kind === "character" ? entry.appearance : entry.description;

  return (
    <article
      id={entry.id}
      className={cn("setting-card flex flex-col gap-4", wrap)}
    >
      <header className="space-y-1.5 border-b border-border/80 pb-4">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-medium tracking-[0.06em] text-primary">
            {entry.id}
          </span>
          <span className="text-xs text-muted-foreground">{kindLabel}</span>
        </div>
        <h2 className={cn("font-serif text-2xl font-bold leading-tight text-foreground", wrap)}>
          {entry.name}
        </h2>
        {kind === "character" && entry.aliases?.length ? (
          <p className={cn("text-xs text-muted-foreground", wrap)}>
            别名：{entry.aliases.join("、")}
          </p>
        ) : null}
      </header>

      <div className="space-y-1.5">
        <div className="text-xs font-medium tracking-[0.04em] text-muted-foreground">
          固定描述
        </div>
        <p className={cn("text-sm leading-relaxed text-foreground whitespace-pre-wrap", wrap)}>
          {description}
        </p>
      </div>

      {entry.appears_in.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="mr-0.5 text-xs text-muted-foreground">出场场次</span>
          {entry.appears_in.map(sceneId => (
            <span
              key={sceneId}
              className="rounded-sm border border-border/70 bg-paper-card px-1.5 py-0.5 font-mono text-2xs text-secondary-foreground"
            >
              {sceneId}
            </span>
          ))}
        </div>
      )}

      {kind === "character" && (
        <BibleRoleContext role={entry.role} personality={entry.personality} />
      )}
    </article>
  );
}
