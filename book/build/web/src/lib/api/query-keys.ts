import type { Stage } from "../../../../src/contracts/index.js";

export const queryKeys = {
  config: ["config"] as const,
  projects: ["projects"] as const,
  project: (id: string) => ["project", id] as const,
  timeline: (id: string, threadId = "main") => ["timeline", id, threadId] as const,
  threads: (id: string) => ["threads", id] as const,
  bibleImpact: (id: string, version: number | null, boardVersion?: number, source?: number | null) =>
    ["bible-impact", id, version, boardVersion, source] as const,
  stageVersion: (id: string, stage: Stage, version: number) =>
    ["stage-version", id, stage, version] as const,
  diagnosis: (id: string, stage: Stage, version: number) =>
    ["diagnosis", id, stage, version] as const,
  brief: (id: string) => ["brief", id] as const,
  briefVersion: (id: string, version: number) => ["brief-version", id, version] as const,
  briefDraft: (id: string) => ["brief-draft", id] as const,
  directions: (id: string) => ["directions", id] as const,
};
