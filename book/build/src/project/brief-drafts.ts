import type { BriefSuggestion } from "../contracts/brief-draft.js";
export interface BriefDraftRecord {
  version: number; brief_version: number; at: string; idea: string;
  questions: BriefSuggestion["questions"];
}
