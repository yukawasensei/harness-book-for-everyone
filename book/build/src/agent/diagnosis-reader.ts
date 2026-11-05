import { Value } from "typebox/value";
import { DiagnosisSubmissionSchema, validateDiagnosis, type DiagnosisSubmission, type ReadScope } from "../contracts/diagnosis.js";
import { parseStage, type Stage } from "../contracts/index.js";
import type { ProjectStore } from "../project/store.js";
import { DEPENDENCIES, reviewOf } from "../workflow/index.js";

const normalize = (text: string) => text.replace(/\s+/gu, " ").trim();
const strings = (value: unknown): string[] => typeof value === "string" ? [value]
  : Array.isArray(value) ? value.flatMap(strings)
    : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];

/** 不使用 eval/文件路径；只在实际读到的 JSON 中按稳定编号或字段路径定位。 */
function locate(artifact: unknown, location: string): unknown {
  const data = artifact as Record<string, unknown>;
  const id = location.match(/^(S\d{2}(?:-\d{2})?|[CPL]\d{2})(?:\.(.+))?$/);
  if (id) {
    const entries = Object.values(data).flatMap(v => Array.isArray(v) ? v : []);
    const found = entries.find(v => v.scene_id === id[1] || v.shot_id === id[1] || v.id === id[1]);
    // 分镜场号覆盖该场全部镜头；镜号则精确匹配。
    const value = Array.isArray(data.shots) && /^S\d{2}$/.test(id[1]) ? data.shots.filter(v => v.scene_id === id[1]) : found;
    return id[2] && value ? field(value, id[2]) : Array.isArray(value) && !value.length ? undefined : value;
  }
  return field(data, location);
}
function field(value: unknown, path: string): unknown {
  if (!/^[a-zA-Z_][\w]*(?:\[\d+\]|\.[a-zA-Z_][\w]*)*$/.test(path)) return undefined;
  for (const key of path.replace(/\[(\d+)\]/g, ".$1").split(".")) {
    if (!value || typeof value !== "object" || !Object.hasOwn(value, key)) return undefined;
    value = (value as Record<string, unknown>)[key];
  }
  return value;
}

export class DiagnosisReader {
  private read = new Map<Stage, { version: number; artifact: unknown }>();
  private basis;
  constructor(private store: ProjectStore, private id: string, readonly stage: Stage, readonly version: number) {
    const project = store.load(id);
    if (reviewOf(project.stages[stage], version).status === "discarded") throw new Error("已丢弃版本不能启动诊断");
    store.readVersion(id, stage, version);
    const source = project.provenance?.[stage]?.[version];
    this.basis = structuredClone(source?.original_based_on ?? source?.based_on ?? {});
  }
  get read_scope(): ReadScope { return [...this.read].map(([stage, { version }]) => ({ stage, version })); }
  readTarget() { return this.readVersion(this.stage, this.version); }
  readUpstream(value: unknown) {
    if (typeof value !== "string") throw new Error("上游阶段必须是字符串");
    const stage = parseStage(value);
    const version = this.basis[stage];
    if (!DEPENDENCIES[this.stage].includes(stage) || version === undefined) throw new Error("该阶段不在被评版本的上游来源中，拒绝读取");
    return this.readVersion(stage, version);
  }
  private readVersion(stage: Stage, version: number) {
    const artifact = this.store.readVersion(this.id, stage, version);
    this.read.set(stage, { version, artifact });
    return { stage, version, artifact };
  }
  validate(input: unknown): DiagnosisSubmission {
    if (!Value.Check(DiagnosisSubmissionSchema, input)) throw new Error("诊断提交只允许 summary 和 issues，问题须有完整字段；read_scope 由 Harness 记录");
    validateDiagnosis(this.stage, { ...input, read_scope: this.read_scope });
    if (!this.read.has(this.stage)) throw new Error("未读取被评版本，请先 read_version");
    for (const issue of input.issues) {
      const qualified = issue.location.match(/^(story|script|bible|board)@([1-9]\d*):(.+)$/);
      const stage = qualified ? parseStage(qualified[1]) : this.stage;
      const read = this.read.get(stage);
      if (!read || (qualified && read.version !== Number(qualified[2]))) throw new Error(`${issue.issue_id} 引用上游未读版本，请先 read_upstream，且只能评价实际已读版本`);
      const value = locate(read.artifact, qualified?.[3] ?? issue.location);
      if (value === undefined) throw new Error(`${issue.issue_id} 位置不存在：${issue.location}`);
      if (!normalize(strings(value).join("\n")).includes(normalize(issue.quote))) throw new Error(`${issue.issue_id} 原文不符：quote 必须是 ${issue.location} 位置文本的原文子串（仅规范化空白）`);
    }
    return structuredClone(input);
  }
}
