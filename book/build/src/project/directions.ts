import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { validateDirectionSet, validateDirectionSelection, type DirectionSet } from "../contracts/directions.js";
import type { Project } from "./store.js";
import { versionFile } from "./paths.js";

export interface DirectionDecision {
  direction_set: number | null; selected_option_id?: string; skipped?: true; note?: string;
}
export interface DirectionVersions { current_version: number | null; versions: number[]; selection: DirectionDecision | null }
export type SavedDirectionSet = DirectionSet & { based_on: { brief?: number } };
export interface DirectionState extends DirectionVersions { direction_set: SavedDirectionSet | null }

/** 只由服务端人的操作入口选择；模型工具只有 propose，没有 select。 */
export class ProjectDirections {
  constructor(private access: {
    load: (id: string) => Project; save: (project: Project) => void;
    path: (id: string, ...parts: string[]) => string;
  }) {}
  read(id: string): DirectionState {
    const state = this.access.load(id).directions ?? { current_version: null, versions: [], selection: null };
    return { ...state, direction_set: state.current_version === null ? null : this.readVersion(id, state.current_version) };
  }
  readVersion(id: string, version: number): SavedDirectionSet {
    const file = versionFile(version);
    if (!this.access.load(id).directions?.versions.includes(version)) throw new Error(`方向集版本不存在：v${version}`);
    const saved = JSON.parse(readFileSync(this.access.path(id, "directions", file), "utf8")) as SavedDirectionSet;
    validateDirectionSet({ options: saved.options });
    return saved;
  }
  propose(id: string, input: unknown): number {
    const project = this.access.load(id);
    validateDirectionSet(input);
    const version = (project.directions?.versions.at(-1) ?? 0) + 1;
    const file = this.access.path(id, "directions", versionFile(version));
    mkdirSync(this.access.path(id, "directions"), { recursive: true });
    writeFileSync(file, `${JSON.stringify({ ...input, based_on: project.brief ? { brief: project.brief.current_version } : {} }, null, 2)}\n`, { flag: "wx", mode: 0o600 });
    project.directions = { current_version: version, versions: [...project.directions?.versions ?? [], version], selection: null };
    this.access.save(project);
    return version;
  }
  select(id: string, input: unknown): DirectionState {
    validateDirectionSelection(input);
    const project = this.access.load(id), state = this.read(id);
    if ("option_id" in input && !state.direction_set?.options.some(o => o.option_id === input.option_id))
      throw new Error("方向选项不存在，请先提出方向并选择当前方向集中的编号");
    project.directions = { current_version: state.current_version, versions: state.versions,
      selection: { direction_set: state.current_version, ...("skip" in input ? { skipped: true } : { selected_option_id: input.option_id }), ...(input.note ? { note: input.note } : {}) } };
    this.access.save(project);
    return this.read(id);
  }
}

/** 可信存储边界使用；模型自述、补充要求与旧方向选择均不能解锁。 */
export function directionSource(state: DirectionState) {
  const choice = state.selection;
  if (!choice || choice.direction_set !== state.current_version || (!choice.skipped
    && !state.direction_set?.options.some(o => o.option_id === choice.selected_option_id)))
    throw new Error("尚未选定故事方向：请先调用 propose_directions 提出 2–3 个方向，等待用户选定或明确跳过后再调用 write_draft");
  return { based_on: choice.direction_set === null ? {} : { direction_set: choice.direction_set },
    ...(choice.skipped ? { skipped: true as const } : { selected_option_id: choice.selected_option_id! }) };
}
