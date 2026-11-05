import { parseStage, validateVersionMetadata, type Stage, type VersionMetadata } from "../contracts/index.js";
import { sameBasis } from "./provenance.js";
import { readOptional, writeJson, type Checkpoint } from "./checkpoints.js";
import { validateRating, SCORE_LABELS, type Dimension } from "./ratings.js";
import { STAGES } from "../contracts/index.js";
import { reviewOf } from "../workflow/index.js";
import type { Project, ProjectStore } from "./store.js";
import type { RunInfo } from "../server/protocol.js";

/** 附属版本记录、暂存、运行锁与人工评分；共用项目路径边界。 */
export class ProjectRecords {
  constructor(private store: ProjectStore, private path: (id: string, ...parts: string[]) => string, private save: (project: Project) => void) {}
  saveVersionMetadata(id: string, stage: Stage, version: number, metadata: VersionMetadata): void {
    parseStage(stage);
    const project = this.store.load(id);
    if (!project.stages[stage].versions.includes(version)) throw new Error(`草稿版本不存在：${stage} v${version}`);
    validateVersionMetadata(metadata);
    const source = metadata.revision.revise_from;
    if (source !== null && (source >= version || !project.stages[stage].versions.includes(source))) throw new Error("修改来源版本不存在或不早于新版本");
    ((project.version_metadata ??= {})[stage] ??= {})[version] = structuredClone(metadata);
    this.save(project);
  }

  saveDiagnosisSource(id: string, stage: Stage, version: number, from: number) {
    const project = this.store.load(id), source = project.provenance?.[stage]?.[version];
    const diagnosis = reviewOf(project.stages[stage], from).diagnosis_source;
    if (source && diagnosis) { source.diagnosis = structuredClone(diagnosis); this.save(project); }
  }

  readStaging(id: string, stage: Stage) {
    parseStage(stage); return readOptional<Checkpoint>(this.path(id, "staging", `${stage}.json`));
  }

  saveStaging(id: string, stage: Stage, snapshot: Checkpoint["snapshot"], basis = this.store.basis(id, stage)) {
    parseStage(stage); this.path(id, "staging", `${stage}.json.tmp`); writeJson(this.path(id, "staging", `${stage}.json`), { based_on: basis, snapshot });
  }

  assertStagingCurrent(id: string, stage: Stage, reviseFrom?: number) {
    const saved = this.readStaging(id, stage);
    if (!saved || saved.snapshot.finalized_version !== null) throw new Error("没有可继续的暂存");
    if (!sameBasis(saved.based_on, this.store.basis(id, stage))) throw new Error("暂存来源已变化，请重新开始");
    const source = saved.snapshot.scene_changes?.revise_from ?? null;
    if (source !== (reviseFrom ?? null)) throw new Error("暂存修改来源不同，请重新开始或选择原修改版本");
    return saved;
  }

  saveRunLock(id: string, run: RunInfo) { this.path(id, "run-lock.json.tmp"); writeJson(this.path(id, "run-lock.json"), { status: "running", ...run }); }

  finishRunLock(id: string) { this.path(id, "run-lock.json.tmp"); writeJson(this.path(id, "run-lock.json"), { status: "finished" }); }

  lastInterruptedRun(id: string) {
    const lock = readOptional<RunInfo & { status: string }>(this.path(id, "run-lock.json"));
    return lock?.status === "interrupted" ? { ...lock, stop_reason: "interrupted", errors: [] as string[] } : null;
  }

  recoverInterruptedRuns() {
    for (const project of this.store.list()) {
      const file = this.path(project.id, "run-lock.json"), lock = readOptional<RunInfo & { status: string }>(file);
      if (lock?.status !== "running") continue;
      this.path(project.id, "run-lock.json.tmp");
      writeJson(file, { ...lock, status: "interrupted" });
      this.store.auditAction(project.id, "interrupted", { stage: lock.stage, run_id: lock.id });
    }
  }

  saveRating(id: string, stage: Stage, version: number, input: unknown): Project {
    parseStage(stage);
    const project = this.store.load(id);
    if (!project.stages[stage].versions.includes(version)) throw new Error("评分版本不存在");
    const value = validateRating(stage, input);
    const rating = { ...value, at: new Date().toISOString(), actor: this.store.userId ?? "local", source: "human" as const };
    ((project.ratings ??= {})[stage] ??= {})[version] = rating;
    this.save(project);
    this.store.auditAction(id, "human_rating", { stage, version, rating });
    return project;
  }

  exportRatings(id: string) {
    const project = this.store.load(id);
    const rows = STAGES.flatMap(stage => Object.entries(project.ratings?.[stage] ?? {}).map(([version, rating]) => ({
      stage, version: Number(version), ...rating,
      review_status: reviewOf(project.stages[stage], Number(version)).status,
      adopted: project.stages[stage].adopted_version === Number(version),
      stage_status: project.stages[stage].status,
    })));
    const averages: Partial<Record<Dimension, number>> = {};
    for (const key of Object.keys(SCORE_LABELS) as Dimension[]) {
      const values = rows.flatMap(r => r.scores[key] === undefined ? [] : [r.scores[key]!]);
      if (values.length) averages[key] = values.reduce((a, b) => a + b, 0) / values.length;
    }
    return { project_id: id, rubric: "human-v1", notice: "人工评分仅供质量审阅，不作为结构签收门；均分覆盖全部已评分版本，非独立样本。", rows, averages };
  }

}
