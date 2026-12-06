import type { Stage, Artifacts } from "../contracts/index.js";
import type { StoredBrief as Brief } from "../contracts/brief.js";
import { briefInput } from "../contracts/brief-input.js";

export type Basis = Partial<Record<Stage | "brief" | "direction_set", number>>;
export interface Source {
  diagnosis?: import("../workflow/index.js").DiagnosisSource;
  based_on: Basis;
  selected_option_id?: string;
  skipped?: true;
  original_based_on?: Basis;
  validity_confirmation?: { reason: string; at: string };
  generated_by?: "reassemble";
  assembly_template?: string;
  reassembled_from?: number;
}
export type Provenance = Partial<Record<Stage, Record<number, Source>>>;
export interface BriefContext { current: Brief | null; read: (version: number) => Brief }
export function briefDependencyChanged(stage: Stage, basis: Basis | undefined, context?: BriefContext): boolean {
  if (!context || (stage !== "story" && stage !== "board")) return false;
  const before = briefInput(basis?.brief === undefined ? null : context.read(basis.brief));
  const after = briefInput(context.current);
  return JSON.stringify(stage === "board" ? before.visual_style ?? {} : before)
    !== JSON.stringify(stage === "board" ? after.visual_style ?? {} : after);
}
export interface BibleChange { id: string; name: string; fields: string[] }
export function compareBible(before: Artifacts["bible"], after: Artifacts["bible"]) {
  const changes: BibleChange[] = [];
  for (const group of ["characters", "props", "locations"] as const) {
    const old = new Map(before[group].map(entry => [entry.id, entry]));
    const next = new Map(after[group].map(entry => [entry.id, entry]));
    for (const id of new Set([...old.keys(), ...next.keys()])) {
      const a = old.get(id), b = next.get(id);
      const fields = !a ? ["added"] : !b ? ["removed"] : [...new Set([...Object.keys(a), ...Object.keys(b)])]
        .filter(key => JSON.stringify((a as Record<string, unknown>)[key]) !== JSON.stringify((b as Record<string, unknown>)[key]));
      if (fields.length) changes.push({ id, name: b?.name ?? a!.name, fields });
    }
  }
  return changes;
}
