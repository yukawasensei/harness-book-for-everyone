import { STAGES, type Stage } from "../contracts/index.js";
import type { ProjectStore } from "../project/store.js";
import { assertRunnable } from "../workflow/index.js";
import { stagePrompt } from "../agent/prompts.js";
import type { ProjectDetail, RunInfo, RunResult } from "./protocol.js";

export function projectDetail(store: ProjectStore, id: string, running: RunInfo | null, last: RunResult | null): ProjectDetail {
  const project = store.load(id);
  const reasons = Object.fromEntries(STAGES.map(stage => {
    try { assertRunnable(project.stages, stage); stagePrompt(stage); return [stage, null]; }
    catch (error) { return [stage, error instanceof Error ? error.message : "阶段不可运行"]; }
  })) as Record<Stage, string | null>;
  const staging = Object.fromEntries(STAGES.map(stage => {
    const saved = store.readStaging(id, stage);
    return [stage, saved?.snapshot.finalized_version === null ? {
      count: (saved.snapshot.scenes ?? []).length,
      revise_from: saved.snapshot.scene_changes?.revise_from ?? null,
      based_on: saved.based_on,
    } : null];
  })) as ProjectDetail["staging"];
  return { ...project, updated_at: store.updatedAt(id), staging, bible_impact: store.bibleImpact(id), reassemble_reason: store.reassembleReason(id), running: running, last_run: last ?? store.lastInterruptedRun(id), run_blocked_reasons: reasons };
}

