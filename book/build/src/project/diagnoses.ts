import type { Stage } from "../contracts/index.js";
import type { Diagnosis, ReadScope } from "../contracts/diagnosis.js";

export interface DiagnosisRecord {
  id: string; stage: Stage; version: number; at: string;
  source: "model_reference"; model: string | null; rubric_version: string;
  read_scope: ReadScope; duration_ms: number; stop_reason: string; errors: string[];
  diagnosis: Diagnosis | null;
}
export type DiagnosisOutcome = Pick<DiagnosisRecord, "model" | "read_scope" | "duration_ms" | "stop_reason" | "errors" | "diagnosis">;
