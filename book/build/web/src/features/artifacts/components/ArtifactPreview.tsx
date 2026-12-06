import type { Artifacts, SceneChanges, Stage } from "../../../../../src/contracts/index.js";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { stageNames } from "../lib/stage-names.js";
import { BiblePreview } from "./BiblePreview";
import { BoardPreview } from "./board";

function revisionMetaText(revision?: SceneChanges): string | null {
  if (revision?.revise_from == null) return null;
  return `基于 v${revision.revise_from} 修改${revision.resubmitted.length ? ` · 重交 ${revision.resubmitted.join("、")}` : ""}`;
}

function paperKicker(stage: Stage, version?: number | null): string {
  return version != null ? `${stageNames[stage]} · 第 ${version} 版` : stageNames[stage];
}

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
    ? <button type="button" onClick={onCompare} className="min-h-list-row block text-left text-ui text-muted-foreground hover:text-foreground">{summary}</button>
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
    return (
      <BiblePreview
        bible={value as Artifacts["bible"]}
        version={version}
        revisionSummary={revisionSummary}
      />
    );
  }

  if (stage === "story") {
    const story = value as Artifacts["story"];
    return (
      <article className={cn("space-y-6 text-foreground max-w-prose", wrap)}>
        <header className="space-y-3 border-b border-border/80 pb-5">
          <div>
            <div className="mb-1.5 text-xs font-medium tracking-[0.04em] text-primary">
              {paperKicker("story", version)}
            </div>
            <h2 className="font-serif text-2xl font-bold leading-tight tracking-tight text-foreground">{story.title}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>类型：{story.genre}</span>
            <span aria-hidden="true" className="text-border">·</span>
            <span>受众：{story.audience}</span>
            <span aria-hidden="true" className="text-border">·</span>
            <span>目标时长：{story.target_minutes} 分钟</span>
          </div>
          {revisionSummary}
          <blockquote className="border-l-2 border-primary/40 pl-3.5 py-1.5 text-sm text-foreground/90 bg-paper-card rounded-r">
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
      <header className="space-y-3 border-b border-border/80 pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-1.5 text-xs font-medium tracking-[0.04em] text-primary">
              {paperKicker("script", version)}
            </div>
            <h2 className="font-serif text-2xl font-bold leading-tight tracking-tight text-foreground">剧本</h2>
          </div>
          <p className="text-xs text-muted-foreground">共 {script.scenes.length} 场</p>
        </div>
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
                <div key={idx} className={wrap}>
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
