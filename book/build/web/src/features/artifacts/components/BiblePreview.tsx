import type { ReactNode } from "react";
import type { Artifacts } from "../../../../../src/contracts/index.js";
import { cn } from "@/lib/utils";
import { BibleRoleContext } from "./BibleRoleContext";

const wrap = "min-w-0 max-w-full break-words break-all";

export function BiblePreview({
  bible,
  version,
  revisionSummary,
}: {
  bible: Artifacts["bible"];
  version?: number | null;
  revisionSummary?: ReactNode;
}) {
  const catalogGroups = [
    ["props", "道具"],
    ["locations", "地点"],
  ] as const;

  return (
    <div className={cn("space-y-10 text-sm", wrap)}>
      <header className="space-y-3 border-b border-border/80 pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-1.5 text-xs font-medium tracking-[0.04em] text-primary">
              {version != null ? `设定集 · 第 ${version} 版` : "设定集"}
            </div>
            <h2 className="font-serif text-2xl font-bold leading-tight tracking-tight text-foreground">设定集</h2>
          </div>
          <div className="text-xs text-muted-foreground">
            角色 {bible.characters.length} · 道具 {bible.props.length} · 地点 {bible.locations.length}
          </div>
        </div>
        {revisionSummary}
      </header>

      <section className="space-y-5" aria-label="角色小传">
        <div className="flex items-baseline justify-between border-b border-border/80 pb-2.5">
          <h3 className="font-serif text-lg font-semibold text-foreground">角色小传</h3>
          <span className="font-mono text-xs text-muted-foreground">
            {String(bible.characters.length).padStart(2, "0")}
          </span>
        </div>
        {!bible.characters.length && <p className="text-muted-foreground text-xs">无关键角色</p>}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 xl:gap-x-6">
          {bible.characters.map(entry => (
            <article
              key={entry.id}
              id={entry.id}
              className={cn(
                "setting-card flex flex-col gap-3 rounded-sm border border-border/70 bg-paper-card p-4 sm:p-5",
                wrap,
              )}
            >
              <header className="flex items-baseline justify-between gap-2.5 border-b border-border/70 pb-2.5">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-mono text-2xs font-medium tracking-[0.06em] text-primary">
                    {entry.id}
                  </span>
                  <h4 className={cn("font-serif text-[19px] font-bold leading-snug text-foreground", wrap)}>
                    {entry.name}
                  </h4>
                  {entry.aliases?.length ? (
                    <span className={cn("text-xs text-muted-foreground", wrap)}>
                      别名：{entry.aliases.join("、")}
                    </span>
                  ) : null}
                </div>
              </header>
              <div>
                <div className="mb-1 text-2xs font-medium tracking-[0.04em] text-muted-foreground">
                  固定描述
                </div>
                <p className={cn("text-sm text-foreground", wrap)}>{entry.appearance}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="mr-0.5 text-2xs text-muted-foreground">出场场次</span>
                {entry.appears_in.map(sceneId => (
                  <span
                    key={sceneId}
                    className="rounded-sm border border-border/70 bg-paper px-1.5 py-0.5 font-mono text-2xs text-secondary-foreground"
                  >
                    {sceneId}
                  </span>
                ))}
              </div>
              <BibleRoleContext role={entry.role} personality={entry.personality} />
            </article>
          ))}
        </div>
      </section>

      {catalogGroups.map(([group, label]) => (
        <section key={group} className="space-y-4" aria-label={label}>
          <div className="flex items-baseline justify-between border-b border-border/80 pb-2.5">
            <h3 className="font-serif text-lg font-semibold text-foreground">{label}</h3>
            <span className="font-mono text-xs text-muted-foreground">
              {String(bible[group].length).padStart(2, "0")}
            </span>
          </div>
          {!bible[group].length && <p className="text-muted-foreground text-xs">无关键{label}</p>}
          <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2 xl:gap-x-7">
            {bible[group].map(entry => (
              <article
                key={entry.id}
                id={entry.id}
                className={cn("setting-card flex flex-col gap-1.5 border-b border-border/70 py-3", wrap)}
              >
                <header className="flex items-baseline gap-2">
                  <span className="shrink-0 font-mono text-2xs font-medium text-primary">{entry.id}</span>
                  <h4 className={cn("font-serif text-[15px] font-semibold text-foreground", wrap)}>
                    {entry.name}
                  </h4>
                </header>
                <p className={cn("text-ui text-secondary-foreground", wrap)}>{entry.description}</p>
                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  <span className="mr-0.5 text-2xs text-muted-foreground">出场场次</span>
                  {entry.appears_in.map(sceneId => (
                    <span
                      key={sceneId}
                      className="rounded-sm border border-border/70 bg-paper-card px-1.5 py-0.5 font-mono text-2xs text-muted-foreground"
                    >
                      {sceneId}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}

      <p className="pt-1 text-xs text-muted-foreground">
        覆盖检查与固定描述粗筛通过仍需人工审阅：请核对人物、关键道具、场景及视觉细节。
      </p>
    </div>
  );
}
