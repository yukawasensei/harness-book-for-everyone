import { readFileSync } from "node:fs";
import { assembleBoard, boardInput } from "../contracts/board.js";
import type { Artifacts, Stage } from "../contracts/index.js";
import { briefInput } from "../contracts/brief-input.js";
import { assertRunnable, reviewOf } from "../workflow/index.js";
import { compareBible } from "./provenance.js";
import type { ProjectStore } from "./store.js";

/** 历史来源、影响分析与零模型重拼装；不修改旧版本。 */
export class ProjectSources {
  constructor(private store: ProjectStore) {}
  revisionContext(id: string, stage: Stage, version: number): { original_json: string; note: string } {
    const project = this.store.load(id);
    assertRunnable(project.stages, stage);
    const review = reviewOf(project.stages[stage], version);
    if (review.status !== "changes_requested" || !review.note?.trim()) {
      throw new Error(`不能按意见修改 ${stage} v${version}：必须是有修改意见的 changes_requested 版本`);
    }
    const artifact = this.store.readVersion(id, stage, version);
    const original_json = stage === "board" ? JSON.stringify(boardInput(artifact as Artifacts["board"]), null, 2) : readFileSync(this.store.artifactPath(id, stage, version), "utf8");
    return { original_json, note: review.note };
  }

  bibleImpact(id: string, bibleVersion?: number) {
    const project = this.store.load(id), current = project.stages.bible.adopted_version;
    const version = project.stages.board.versions.at(-1);
    if (bibleVersion !== undefined) this.store.readVersion(id, "bible", bibleVersion);
    const target = bibleVersion ?? current;
    const source = bibleVersion === undefined
      ? version === undefined ? undefined : project.provenance?.board?.[version]?.based_on.bible
      : project.version_metadata?.bible?.[bibleVersion]?.revision.revise_from ?? undefined;
    if (target === null || source === undefined) return { unknown: true, from: null, to: target, changes: [], shots: [] };
    const changes = compareBible(this.store.readVersion(id, "bible", source), this.store.readVersion(id, "bible", target));
    const ids = new Set(changes.map(c => c.id));
    const shots = version === undefined ? [] : this.store.readVersion(id, "board", version).shots.filter(s => [s.location_id, ...s.character_ids, ...s.prop_ids].some(i => ids.has(i))).map(s => s.shot_id);
    return { unknown: false, from: source, to: target, changes, shots };
  }

  reassembleReason(id: string): string | null {
    try { this.reassemblyInput(id); return null; }
    catch (error) {
      return error instanceof Error && !("code" in error) && !(error instanceof SyntaxError)
        ? error.message : "无法读取拼装来源，请检查本地项目文件。";
    }
  }

  private reassemblyInput(id: string) {
    const project = this.store.load(id), version = project.stages.board.versions.at(-1);
    assertRunnable(project.stages, "board");
    if (version === undefined || project.stages.board.status !== "stale") throw new Error("重新拼装需要待更新的最新分镜板");
    const source = project.provenance?.board?.[version];
    const basis = source?.original_based_on ?? source?.based_on;
    if (!basis?.bible || basis.script !== project.stages.script.adopted_version || basis.story !== project.stages.story.adopted_version) throw new Error("来源未知或故事/剧本版本变化，请重新运行分镜板");
    const original = this.store.readVersion(id, "board", version);
    const bible = this.store.readAdopted(id, "bible");
    const brief = this.store.readBrief(id).brief;
    const { visual_style: oldStyle, ...oldCreative } = briefInput(basis.brief === undefined ? null : this.store.readBriefVersion(id, basis.brief));
    const { visual_style: nextStyle, ...nextCreative } = briefInput(brief);
    if (JSON.stringify(oldCreative) !== JSON.stringify(nextCreative)) throw new Error("简报创作约束变化，请重新运行分镜板；不能仅重拼提示词");
    const styleChanged = JSON.stringify(oldStyle ?? {}) !== JSON.stringify(nextStyle ?? {});
    const changes = compareBible(this.store.readVersion(id, "bible", basis.bible), bible);
    if ((!changes.length && !styleChanged) || changes.some(c => c.fields.some(f => !["appearance", "description"].includes(f)))) throw new Error("仅固定描述（appearance/description）变化时可重新拼装");
    return { bible, original, version, brief };
  }

  reassembleBoard(id: string, confirmed = false) {
    if (!confirmed) throw new Error("重新拼装需要二次确认");
    const { bible, original, version: sourceVersion, brief } = this.reassemblyInput(id);
    const board = assembleBoard(boardInput(original), this.store.readAdopted(id, "script"), bible, brief);
    const version = this.store.writeDraft(id, "board", board, "reassemble", sourceVersion);
    this.store.auditAction(id, "reassemble", { stage: "board", version, reassembled_from: sourceVersion, model_calls: 0 });
    return version;
  }

}
