import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { ProjectDiagnoses, type DiagnosisOutcome } from "./diagnoses.js";
import { ProjectBriefDrafts } from "./brief-drafts.js";
import type { StoredBrief as Brief } from "../contracts/brief.js";
import { validateBoard } from "../contracts/board.js";
import { parseStage, validateArtifact, validateBibleCoverage, type Artifacts, type Stage, type VersionMetadata } from "../contracts/index.js";
import { boardShots, validateShotFields } from "../contracts/shot-rules.js";
import { adoptDraft, assertAdopted, assertRunnable, recordDraft, reviewDraft, reviewOf, type Workflow } from "../workflow/index.js";
import { currentBasis, refreshStale, type Basis, type Provenance, type Source } from "./provenance.js";
import { ProjectDirections, directionSource, type DirectionVersions } from "./directions.js";
import { ProjectBriefs, type BriefVersions } from "./briefs.js";
import { ProjectFiles } from "./files.js";
import { ProjectRecords } from "./records.js";
import { ProjectSources } from "./sources.js";
import { PROJECT_FORMAT } from "./format.js";
import type { Ratings } from "./ratings.js";
import type { Checkpoint } from "./checkpoints.js";
import type { RunInfo } from "../server/protocol.js";

export interface Project {
  brief?: BriefVersions;
  directions?: DirectionVersions;
  format_version: typeof PROJECT_FORMAT;
  id: string;
  title: string;
  stages: Workflow;
  version_metadata?: Partial<Record<Stage, Record<number, VersionMetadata>>>;
  provenance?: Provenance;
  ratings?: Ratings;
}

/** 单进程本地存储；支持业务暂存与残留运行恢复，不提供跨文件事务；hosted 实例固定一个租户。 */
export class ProjectStore extends ProjectFiles {
  readonly briefDrafts = new ProjectBriefDrafts(this, (id, ...parts) => this.path(id, ...parts));
  private readonly diagnoses = new ProjectDiagnoses(this, (id, ...parts) => this.path(id, ...parts));
  readDiagnoses(id: string, stage: Stage, version: number) { return this.diagnoses.read(id, stage, version); }
  saveDiagnosis(id: string, stage: Stage, version: number, value: DiagnosisOutcome) { return this.diagnoses.save(id, stage, version, value); }
  private readonly records = new ProjectRecords(this, (id, ...parts) => this.path(id, ...parts), project => this.save(project));
  private readonly sources = new ProjectSources(this);
  private readonly briefs = new ProjectBriefs({ load: id => this.load(id), save: (project, brief) => { this.refresh(project, "brief", brief); this.save(project); }, path: (id, ...parts) => this.path(id, ...parts) });
  private readonly directions = new ProjectDirections({ load: id => this.load(id), save: project => this.save(project), path: (id, ...parts) => this.path(id, ...parts) });
  readDirections(id: string) { return this.directions.read(id); }
  readDirectionVersion(id: string, version: number) { return this.directions.readVersion(id, version); }
  proposeDirections(id: string, input: unknown) { return this.directions.propose(id, input); }
  selectDirection(id: string, input: unknown) { return this.directions.select(id, input); }
  readBrief(id: string) { return this.briefs.read(id); }
  readBriefVersion(id: string, version: number) { return this.briefs.readVersion(id, version); }
  saveBrief(id: string, input: unknown) { return this.briefs.save(id, input); }

  basis(id: string, stage: Stage): Basis {
    const project = this.load(id);
    return currentBasis(project.stages, stage, project.brief?.current_version);
  }

  private refresh(project: Project, changed: Stage | "brief", current?: Brief) {
    refreshStale(project.stages, project.provenance ?? {}, changed, {
      current: current ?? this.readBrief(project.id).brief,
      read: version => this.readBriefVersion(project.id, version),
    });
  }

  writeDraft<S extends Stage>(id: string, stage: S, artifact: unknown, generatedBy?: Source["generated_by"], reassembledFrom?: number): number {
    parseStage(stage);
    const project = this.load(id);
    assertRunnable(project.stages, stage);
    const direction = stage === "story" ? directionSource(this.readDirections(id)) : null;
    if (stage === "board") validateShotFields(boardShots(artifact), true);
    this.validate(id, stage, artifact); // 在创建目录或文件之前验收。
    const version = (project.stages[stage].versions.at(-1) ?? 0) + 1;
    const file = this.artifactPath(id, stage, version);
    mkdirSync(this.path(id, "artifacts", stage), { recursive: true });
    writeFileSync(file, `${JSON.stringify(artifact, null, 2)}\n`, { flag: "wx", mode: 0o600 });
    recordDraft(project.stages, stage, version);
    const sources: Provenance = project.provenance ??= {};
    const stageSources: Record<number, Source> = sources[stage] ??= {};
    stageSources[version] = { ...direction, based_on: { ...currentBasis(project.stages, stage, project.brief?.current_version), ...direction?.based_on }, ...(stage === "board" ? { assembly_template: (artifact as Artifacts["board"]).assembly_template } : {}), ...(generatedBy ? { generated_by: generatedBy, reassembled_from: reassembledFrom } : {}) };
    if (stage === "board" || stage === "story") this.refresh(project, stage);
    this.save(project);
    return version;
  }

  readAdopted<S extends Stage>(id: string, stage: S): Artifacts[S] {
    parseStage(stage);
    const states = this.load(id).stages;
    assertAdopted(states, stage);
    return this.readVersion(id, stage, states[stage].adopted_version!);
  }

  readVersion<S extends Stage>(id: string, stage: S, version: number): Artifacts[S] {
    const file = this.artifactPath(id, stage, version);
    if (!this.load(id).stages[stage].versions.includes(version)) throw new Error(`草稿版本不存在：${stage} v${version}`);
    const artifact: unknown = JSON.parse(readFileSync(file, "utf8"));
    const source = this.load(id).provenance?.[stage]?.[version];
    if (stage === "board") {
      validateArtifact(stage, artifact);
      if (!source || source.assembly_template !== (artifact as Artifacts["board"]).assembly_template) throw new Error("分镜板来源记录或拼装模板身份缺失/不一致");
    }
    // 历史版本按原始来源校验；人工确认仅更新有效性声明，不改历史内容。
    if (source) this.validate(id, stage, artifact, source.original_based_on ?? source.based_on);
    else validateArtifact(stage, artifact);
    return artifact;
  }

  private validate<S extends Stage>(id: string, stage: S, artifact: unknown, basis?: Basis): asserts artifact is Artifacts[S] {
    validateArtifact(stage, artifact);
    const read = <D extends Stage>(dependency: D): Artifacts[D] => {
      if (basis !== undefined) {
        if (basis[dependency] === undefined) throw new Error(`来源记录缺少 ${dependency}`);
        return this.readVersion(id, dependency, basis[dependency]!);
      }
      return this.readAdopted(id, dependency);
    };
    if (stage === "board") { read("story"); validateBoard(artifact, read("script"), read("bible"), basis === undefined ? this.readBrief(id).brief : basis.brief === undefined ? null : this.readBriefVersion(id, basis.brief)); }
    if (stage === "bible") validateBibleCoverage(artifact as Artifacts["bible"], read("script"));
  }

  adopt(id: string, stage: Stage, version: number, confirmed = false): Project {
    parseStage(stage);
    const project = this.load(id);
    // 先检查状态和版本，拒绝时不改磁盘；再检查版本文件没有损坏。
    const alreadyAdopted = project.stages[stage].adopted_version === version;
    const previous = project.stages[stage].adopted_version;
    if (previous !== null && !alreadyAdopted && !confirmed) throw new Error("切换采用版本需要二次确认");
    adoptDraft(project.stages, stage, version);
    this.readVersion(id, stage, version);
    this.refresh(project, stage);
    this.save(project);
    if (!alreadyAdopted) {
      if (previous === null) this.audit(project, stage, version);
      else this.auditAction(id, "switch_adoption", { stage, version, previous, confirmed });
    }
    return project;
  }

  discard(id: string, stage: Stage, version: number, note?: string): Project {
    return this.review(id, stage, version, "discarded", note);
  }

  requestChanges(id: string, stage: Stage, version: number, note?: string, issueIds?: unknown, diagnosisId?: unknown): Project {
    const selection = issueIds === undefined ? null : this.diagnoses.revision(id, stage, version, issueIds, diagnosisId);
    return this.review(id, stage, version, "changes_requested", [note, selection?.note].filter(Boolean).join("\n\n"), selection ? { diagnosis_id: selection.diagnosis_id, version, issue_ids: selection.issue_ids } : undefined);
  }

  private review(id: string, stage: Stage, version: number, status: "discarded" | "changes_requested", note?: string, diagnosisSource?: import("../workflow/index.js").DiagnosisSource): Project {
    parseStage(stage);
    const project = this.load(id);
    reviewDraft(project.stages, stage, version, status, note);
    if (diagnosisSource) project.stages[stage].reviews![version].diagnosis_source = diagnosisSource;
    if (stage === "board") this.refresh(project, stage);
    this.save(project);
    this.audit(project, stage, version);
    return project;
  }

  private audit(project: Project, stage: Stage, version: number): void {
    const { status, at, note, diagnosis_source } = reviewOf(project.stages[stage], version);
    appendFileSync(this.path(project.id, "audit.jsonl"),
      `${JSON.stringify({ actor: this.userId ?? "local", action: status, at, stage, version, ...(diagnosis_source ? { diagnosis_source } : {}), ...(note === undefined ? {} : { note }) })}\n`, { mode: 0o600 });
  }

  confirmValid(id: string, stage: Stage, reason: string, confirmed = false) {
    const project = this.load(id), state = project.stages[stage], version = state.adopted_version;
    if (!confirmed) throw new Error("确认仍然有效需要二次确认");
    if (typeof reason !== "string" || !reason.trim()) throw new Error("确认有效必须填写理由");
    if (state.status !== "stale" || version === null) throw new Error("只有待更新的采用版本可确认有效");
    assertRunnable(project.stages, stage);
    const artifact = this.readVersion(id, stage, version);
    this.validate(id, stage, artifact, currentBasis(project.stages, stage, project.brief?.current_version));
    const sources = ((project.provenance ??= {})[stage] ??= {});
    const previous = sources[version]?.based_on;
    const basis = { ...currentBasis(project.stages, stage, project.brief?.current_version), ...(previous?.direction_set === undefined ? {} : { direction_set: previous.direction_set }) };
    sources[version] = { ...sources[version], based_on: basis, ...(previous ? { original_based_on: sources[version]?.original_based_on ?? previous } : {}), validity_confirmation: { reason, at: new Date().toISOString() } };
    this.refresh(project, stage);
    this.save(project);
    this.auditAction(id, "confirmed_valid", { stage, version, reason, previous, based_on: sources[version].based_on });
    return project;
  }

  saveDiagnosisSource(id: string, stage: Stage, version: number, from: number) { this.records.saveDiagnosisSource(id, stage, version, from); }
  saveVersionMetadata(id: string, stage: Stage, version: number, metadata: VersionMetadata) { this.records.saveVersionMetadata(id, stage, version, metadata); }
  revisionContext(id: string, stage: Stage, version: number) { return this.sources.revisionContext(id, stage, version); }
  bibleImpact(id: string, version?: number) { return this.sources.bibleImpact(id, version); }
  reassembleReason(id: string) { return this.sources.reassembleReason(id); }
  reassembleBoard(id: string, confirmed = false) { return this.sources.reassembleBoard(id, confirmed); }
  readStaging(id: string, stage: Stage) { return this.records.readStaging(id, stage); }
  saveStaging(id: string, stage: Stage, snapshot: Checkpoint["snapshot"], basis = this.basis(id, stage)) { this.records.saveStaging(id, stage, snapshot, basis); }
  assertStagingCurrent(id: string, stage: Stage, reviseFrom?: number) { return this.records.assertStagingCurrent(id, stage, reviseFrom); }
  saveRunLock(id: string, run: RunInfo) { this.records.saveRunLock(id, run); }
  finishRunLock(id: string) { this.records.finishRunLock(id); }
  lastInterruptedRun(id: string) { return this.records.lastInterruptedRun(id); }
  recoverInterruptedRuns() { this.records.recoverInterruptedRuns(); }
  saveRating(id: string, stage: Stage, version: number, input: unknown) { return this.records.saveRating(id, stage, version, input); }
  exportRatings(id: string) { return this.records.exportRatings(id); }
}
