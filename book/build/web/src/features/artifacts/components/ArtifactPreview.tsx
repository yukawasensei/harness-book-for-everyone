import { revisionMetaText } from "./DecisionBar";
import type { Artifacts, SceneChanges, Stage } from "../../../../../src/contracts/index.js";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { BoardPreview } from "./board";
import { BibleRoleContext } from "./BibleRoleContext";

const wrap = "min-w-0 max-w-full break-words break-all";
const BEAT_LABELS = ["起", "承", "转", "合"] as const;

/** 数据已带「起：」等前缀时不再重复添加。 */
export function formatSynopsisBeat(beat: string, index: number): string {
  const label = BEAT_LABELS[index];
  if (!label) return beat;
  if (beat.startsWith(`${label}：`) || beat.startsWith(`${label}:`)) return beat;
  return `${label}：${beat}`;
}

export function ArtifactPreview({
  stage, value, bible, script: adoptedScript, revision, projectId, version,
  isStale, basedOnLatest, onReassemble, reassembleDisabled, reassembleReason, onExport, onCompare,
}: {
  onCompare?: () => void;
  stage: Stage; value: unknown; bible?: Artifacts["bible"] | null; script?: Artifacts["script"] | null;
  revision?: SceneChanges; projectId?: string; version?: number | null; isStale?: boolean; basedOnLatest?: boolean;
  onReassemble?: () => void; reassembleDisabled?: boolean; reassembleReason?: string | null; onExport?: () => void;
}) {
  const summary = revisionMetaText(revision);
  const revisionSummary = summary ? (onCompare
    ? <button type="button" onClick={onCompare} className="block text-left text-xs text-muted-foreground hover:text-foreground">{summary}</button>
    : <p className="text-xs text-muted-foreground">{summary}</p>) : null;
  const changed = new Set(revision?.revise_from ? revision.resubmitted : []);
  const legend = revision?.revise_from ? (
    <p className="bg-primary/10 text-primary rounded-md px-2.5 py-1 text-xs">高亮：本版重交的场次；其余场沿用原稿。</p>
  ) : null;

  if (stage === "board") {
    return (
      <BoardPreview
        revisionSummary={revisionSummary} board={value as Artifacts["board"]} bible={bible} script={adoptedScript} revision={revision}
        isStale={isStale} basedOnLatest={basedOnLatest} projectId={projectId} version={version}
        onReassemble={onReassemble} reassembleDisabled={reassembleDisabled} reassembleReason={reassembleReason} onExport={onExport}
      />
    );
  }

  if (stage === "bible") {
    const b = value as Artifacts["bible"];
    const groups = [["characters", "角色"], ["props", "道具"], ["locations", "场景"]] as const;
    return (
      <div className={cn("space-y-6 text-sm", wrap)}>
        <header className="space-y-2"><h2 className="text-xl font-bold">设定</h2>{revisionSummary}</header>
        {groups.map(([group, label]) => (
          <section key={group} className="space-y-3" aria-label={label}>
            <h3 className="font-semibold text-base text-foreground">{label} ({b[group].length})</h3>
            {!b[group].length && <p className="text-muted-foreground text-xs">无关键{label}</p>}
            <div className="grid gap-3">
              {b[group].map(entry => (
                <article key={entry.id} id={entry.id} className="setting-card">
                  <div className={cn("rounded-lg border border-border/70 bg-card p-3.5 space-y-2.5", wrap)}>
                    <header className="flex items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-2 min-w-0 flex-wrap">
                        <span className={cn("font-bold text-base text-foreground", wrap)}>{entry.name}</span>
                        {"aliases" in entry && entry.aliases?.length ? (
                          <span className={cn("text-muted-foreground text-xs", wrap)}>别名：{entry.aliases.join("、")}</span>
                        ) : null}
                      </div>
                      <span className="text-muted-foreground text-xs font-mono shrink-0">{entry.id}</span>
                    </header>
                    <div className="space-y-1">
                      <span className="text-xs font-medium text-muted-foreground">固定描述</span>
                      <p className={cn("text-sm leading-relaxed text-foreground", wrap)}>
                        {"appearance" in entry ? entry.appearance : entry.description}
                      </p>
                    </div>
                    <p className={cn("text-muted-foreground text-xs", wrap)}>出场场次：{entry.appears_in.join("、")}</p>
                    {"role" in entry && <BibleRoleContext role={entry.role} personality={entry.personality} />}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
        <p className="text-muted-foreground text-xs pt-1">
          覆盖检查与固定描述粗筛通过仍需人工审阅：请核对人物、关键道具、场景及视觉细节。
        </p>
      </div>
    );
  }

  if (stage === "story") {
    const story = value as Artifacts["story"];
    return (
      <article className={cn("space-y-6 text-foreground max-w-prose", wrap)}>
        <header className="space-y-3">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">{story.title}</h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>类型：{story.genre}</span>
            <span aria-hidden="true" className="text-border">·</span>
            <span>受众：{story.audience}</span>
            <span aria-hidden="true" className="text-border">·</span>
            <span>目标时长：{story.target_minutes} 分钟</span>
          </div>
          {revisionSummary}
          <blockquote className="border-l-2 border-primary/40 pl-3.5 py-1.5 text-sm text-foreground/90 bg-muted/20 rounded-r">
            <span className="font-medium text-xs text-muted-foreground block mb-0.5">一句话冲突</span>
            {story.logline}
          </blockquote>
        </header>

        <div className="space-y-5">
          {story.beats.map((beat, i) => {
            const label = BEAT_LABELS[i] ?? `第 ${i + 1} 幕`;
            let content = beat;
            if (content.startsWith(`${label}：`) || content.startsWith(`${label}:`)) {
              content = content.slice(label.length + 1).trim();
            }
            return (
              <section key={i} className="space-y-1.5" aria-label={label}>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</h3>
                <p className="text-base leading-relaxed text-foreground whitespace-pre-wrap">{content}</p>
              </section>
            );
          })}
        </div>

        <footer className="pt-4 border-t border-border/50 text-xs text-muted-foreground">
          <span className="font-medium mr-1.5">基调：</span>
          <span className="text-foreground/80">{story.tone}</span>
        </footer>
      </article>
    );
  }

  const script = value as Artifacts["script"];
  return (
    <div className={cn("space-y-6 text-sm", wrap)}>
      <header className="space-y-2">
        <h2 className="text-xl font-bold">剧本</h2>
        <p className="text-xs text-muted-foreground">共 {script.scenes.length} 场</p>
        {revisionSummary}
      </header>
      {legend}
      {script.scenes.map(scene => {
        const isSceneRevised = changed.has(scene.scene_id);
        return (
          <article
            key={scene.scene_id}
            id={scene.scene_id}
            className={cn(
              isSceneRevised ? "scene-card scene-revised" : "scene-card",
              "pb-6 border-b border-border/50 last:border-b-0 space-y-3",
              isSceneRevised && "pl-3.5 border-l-2 border-primary/60 bg-accent/10 rounded-r-lg py-2 -mx-2 pr-2"
            )}
          >
            <header className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-base text-foreground">{scene.scene_id} · {scene.heading}</h3>
              {isSceneRevised && <Badge variant="secondary" className="text-xs shrink-0">本版重交</Badge>}
            </header>
            <p className={cn("text-muted-foreground text-xs leading-relaxed whitespace-pre-wrap", wrap)}>{scene.summary}</p>
            <div className="space-y-2 pt-1">
              {scene.lines.map((line, idx) => (
                <div key={idx} className={cn("leading-relaxed", wrap)}>
                  {line.kind === "dialogue" ? (
                    <p className={cn("text-foreground text-sm pl-4", wrap)}>
                      <span className="font-semibold text-foreground">{line.character}：</span>
                      <span>{line.text}</span>
                    </p>
                  ) : (
                    <p className={cn("text-muted-foreground text-sm", wrap)}>{line.text}</p>
                  )}
                </div>
              ))}
            </div>
          </article>
        );
      })}
    </div>
  );
}
