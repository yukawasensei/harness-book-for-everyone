import { mergeBriefSuggestion, validateBriefSuggestion, type BriefSuggestion } from "../contracts/brief-draft.js";
import { readOptional, writeJson } from "./checkpoints.js";
import type { ProjectStore } from "./store.js";

export interface BriefDraftRecord {
  version: number; brief_version: number; at: string; idea: string;
  questions: BriefSuggestion["questions"];
}

/** 起草历史与四工序独立，问题绑定当次生成的简报版本。 */
export class ProjectBriefDrafts {
  constructor(private store: ProjectStore, private path: (id: string, ...parts: string[]) => string) {}
  read(id: string) {
    this.store.load(id);
    const history = readOptional<BriefDraftRecord[]>(this.path(id, "brief", "drafts.json")) ?? [];
    return { latest: history.at(-1) ?? null, history };
  }
  save(id: string, idea: string, input: unknown): BriefDraftRecord {
    validateBriefSuggestion(input);
    const { questions, ...fields } = input;
    const history = this.read(id).history;
    const file = this.path(id, "brief", "drafts.json");
    this.path(id, "brief", "drafts.json.tmp");
    const merged = mergeBriefSuggestion(this.store.readBrief(id).brief, fields);
    const brief_version = this.store.saveBrief(id, merged);
    const record = { version: (history.at(-1)?.version ?? 0) + 1, brief_version,
      at: new Date().toISOString(), idea, questions: structuredClone(questions) };
    writeJson(file, [...history, record]);
    return record;
  }
}
