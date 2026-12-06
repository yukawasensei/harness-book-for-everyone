import type { Usage } from "@earendil-works/pi-ai";
import type { CheckResult } from "../agent-v2/check.js";
import type { RunRecordCompaction, WorkspaceStopReason } from "../server/protocol.js";
import { sumUsage } from "./usage.js";

export function checkRename(before: ReadonlyMap<string, string>, after: ReadonlyMap<string, string>, oldName: string, newName: string) {
  const original_paths = [...before].filter(([, text]) => text.includes(oldName)).map(([path]) => path);
  const remaining = [...after].filter(([, text]) => text.includes(oldName)).map(([path]) => path);
  const missing_replacement = original_paths.filter(path => !after.get(path)?.includes(newName));
  return { synchronized: original_paths.length > 0 && remaining.length === 0 && missing_replacement.length === 0,
    original_paths, remaining, missing_replacement };
}

export function stopForRepeatedFailure(previous: string | null, current: string | null) {
  return current !== null && current === previous;
}

export interface BaselineTurn {
  run_id: string;
  trace: string;
  stop_reason: WorkspaceStopReason;
  observed_length: boolean;
  duration_ms: number;
  turns: number;
  usage: Usage | null;
  compactions: RunRecordCompaction[];
  errors: string[];
  check: CheckResult;
  assembly: CheckResult;
  delivered_files: string[];
  delivered: boolean;
  failure: string | null;
}

export function summarizeTurns(turns: BaselineTurn[], planned: number) {
  const stop_reasons: Record<string, number> = {};
  const failures: Record<string, number> = {};
  const usage = turns.flatMap(turn => turn.usage ? [turn.usage] : []);
  for (const turn of turns) {
    stop_reasons[turn.stop_reason] = (stop_reasons[turn.stop_reason] ?? 0) + 1;
    if (turn.failure) failures[turn.failure] = (failures[turn.failure] ?? 0) + 1;
  }
  return {
    planned, attempted: turns.length,
    structure_passed: turns.filter(turn => turn.check.ok).length,
    delivered: turns.filter(turn => turn.delivered).length,
    turns: turns.reduce((total, turn) => total + turn.turns, 0),
    duration_ms: turns.reduce((total, turn) => total + turn.duration_ms, 0),
    usage: sumUsage(usage) ?? null, usage_reported: usage.length,
    length_observed: turns.filter(turn => turn.observed_length).length,
    stop_reasons, failures,
  };
}
