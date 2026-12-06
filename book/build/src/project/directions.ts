import type { DirectionSet } from "../contracts/directions.js";

export interface DirectionDecision {
  direction_set: number | null; selected_option_id?: string; skipped?: true; note?: string;
}
export interface DirectionVersions { current_version: number | null; versions: number[]; selection: DirectionDecision | null }
export type SavedDirectionSet = DirectionSet & { based_on: { brief?: number } };
export interface DirectionState extends DirectionVersions { direction_set: SavedDirectionSet | null }
