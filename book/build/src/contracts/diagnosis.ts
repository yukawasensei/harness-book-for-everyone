import { Type, type Static } from "typebox";
import { Value } from "typebox/value";
import { STAGE_DIMENSIONS, type Dimension } from "../project/ratings.js";
import type { Stage } from "./index.js";

const closed = { additionalProperties: false } as const;
const text = (maxLength = 2000) => Type.String({ minLength: 1, maxLength, pattern: "\\S" });
export const ReadScopeSchema = Type.Array(Type.Object({
  stage: Type.Union([Type.Literal("story"), Type.Literal("script"), Type.Literal("bible"), Type.Literal("board")]),
  version: Type.Integer({ minimum: 1 }),
}, closed), { maxItems: 4 });
/** 模型只提交这部分；read_scope 由 Harness 的实际读取记录补入。 */
export const DiagnosisSubmissionSchema = Type.Object({
  summary: text(),
  issues: Type.Array(Type.Object({
    issue_id: Type.String({ pattern: "^I(0[1-9]|1[0-2])$" }),
    dimension: Type.Union([Type.Literal("appeal"), Type.Literal("structure"), Type.Literal("character"), Type.Literal("filmability"), Type.Literal("usability")]),
    location: text(300), quote: text(), problem: text(), cause: text(), fix: text(),
    severity: Type.Union([Type.Literal("blocker"), Type.Literal("major"), Type.Literal("minor")]),
  }, closed), { maxItems: 12 }),
}, closed);
export const DiagnosisSchema = Type.Object({ ...DiagnosisSubmissionSchema.properties, read_scope: ReadScopeSchema }, closed);
export type Diagnosis = Static<typeof DiagnosisSchema>;
export type DiagnosisSubmission = Static<typeof DiagnosisSubmissionSchema>;
export type ReadScope = { stage: Stage; version: number }[];
/** 与 evals/rubric.md 的 human-v1 锚点对应；诊断协议变更时递增。 */
export const DIAGNOSIS_RUBRIC_VERSION = "human-v1/diagnosis-v1";

export function validateDiagnosis(stage: Stage, value: unknown): asserts value is Diagnosis {
  const errors = Value.Errors(DiagnosisSchema, value);
  if (errors.length) throw new Error(`诊断不合规：请填写摘要和 0–12 条完整问题，严重度为 blocker/major/minor，不得添加未知字段（${errors.map(e => e.instancePath || "/").join("、")}）`);
  for (const [index, issue] of (value as Diagnosis).issues.entries()) {
    if (issue.issue_id !== `I${String(index + 1).padStart(2, "0")}`) throw new Error("诊断问题编号须从 I01 连续且不重复");
    if (!STAGE_DIMENSIONS[stage].includes(issue.dimension as Dimension)) throw new Error("诊断维度必须属于被评阶段");
  }
}
