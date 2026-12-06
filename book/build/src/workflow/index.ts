import { type Stage } from "../contracts/index.js";

export type StageStatus = "locked" | "ready" | "pending_review" | "adopted" | "stale";
export type ReviewStatus = "pending" | "adopted" | "discarded" | "changes_requested";
export interface DiagnosisSource { diagnosis_id: string; version: number; issue_ids: string[] }
export interface VersionReview { diagnosis_source?: DiagnosisSource; status: ReviewStatus; note?: string; at?: string }
export interface StageState {
  status: StageStatus;
  versions: number[];
  adopted_version: number | null;
  reviews?: Record<number, VersionReview>;
}
export type Workflow = Record<Stage, StageState>;

// 旧版 Web 夹具仍引用初始投影。
export function initialWorkflow(): Workflow {
  const blank = (status: StageStatus = "locked"): StageState => ({ status, versions: [], adopted_version: null });
  return {
    story: blank("ready"), script: blank(),
    bible: blank(), board: blank(),
  };
}
