import { randomUUID } from "node:crypto";
import { parseStage, type Stage } from "../contracts/index.js";
import { DIAGNOSIS_RUBRIC_VERSION, validateDiagnosis, type Diagnosis, type ReadScope } from "../contracts/diagnosis.js";
import { readOptional, writeJson } from "./checkpoints.js";
import type { ProjectStore } from "./store.js";

export interface DiagnosisRecord {
  id: string; stage: Stage; version: number; at: string;
  source: "model_reference"; model: string | null; rubric_version: string;
  read_scope: ReadScope; duration_ms: number; stop_reason: string; errors: string[];
  diagnosis: Diagnosis | null;
}
export type DiagnosisOutcome = Pick<DiagnosisRecord, "model" | "read_scope" | "duration_ms" | "stop_reason" | "errors" | "diagnosis">;
export class ProjectDiagnoses {
  constructor(private store: ProjectStore, private path: (id: string, ...parts: string[]) => string) {}
  private file(id: string, stage: Stage, version: number) {
    parseStage(stage);
    if (!Number.isSafeInteger(version) || version < 1 || !this.store.load(id).stages[stage].versions.includes(version)) throw new Error("诊断目标版本不存在");
    return this.path(id, "diagnoses", stage, `v${version}.json`);
  }
  read(id: string, stage: Stage, version: number) {
    const history = readOptional<DiagnosisRecord[]>(this.file(id, stage, version)) ?? [];
    return { latest: history.at(-1) ?? null, history };
  }
  save(id: string, stage: Stage, version: number, value: DiagnosisOutcome) {
    if (value.diagnosis) validateDiagnosis(stage, value.diagnosis);
    const history = this.read(id, stage, version).history;
    const record: DiagnosisRecord = { ...structuredClone(value), id: randomUUID(), stage, version,
      source: "model_reference", at: new Date().toISOString(), rubric_version: DIAGNOSIS_RUBRIC_VERSION };
    history.push(record);
    this.path(id, "diagnoses", stage, `v${version}.json.tmp`);
    writeJson(this.file(id, stage, version), history);
    return record;
  }
  revision(id: string, stage: Stage, version: number, input: unknown, diagnosisId?: unknown) {
    if (!Array.isArray(input) || !input.length || input.length > 12 || input.some(v => typeof v !== "string") || new Set(input).size !== input.length)
      throw new Error("诊断返工须选择 1–12 个不重复的问题编号");
    const { history, latest } = this.read(id, stage, version);
    const record = diagnosisId === undefined ? latest : history.find(r => r.id === diagnosisId);
    if (!record?.diagnosis || record.stop_reason !== "diagnosis_submitted") throw new Error("未找到该版本可用的诊断，不能按诊断返工");
    const issues = input.map(key => {
      const issue = record.diagnosis!.issues.find(i => i.issue_id === key);
      if (!issue) throw new Error(`诊断问题不存在：${String(key)}`);
      return issue;
    });
    return { diagnosis_id: record.id, issue_ids: input as string[],
      note: `[诊断返工｜仅参考｜${record.id}]\n` + issues.map(i => `${i.issue_id} 位置：${i.location}\n原文：${i.quote}\n问题：${i.problem}\n病因：${i.cause}\n处方：${i.fix}`).join("\n\n") };
  }
}
