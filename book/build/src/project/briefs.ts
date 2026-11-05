import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { briefCompleteness, validateBrief, type StoredBrief as Brief } from "../contracts/brief.js";
import type { Project } from "./store.js";
import { versionFile } from "./paths.js";

export interface BriefVersions { current_version: number; versions: number[] }

/** 人拥有的输入；保存即生效，不进入四工序的审阅与采用状态机。 */
export class ProjectBriefs {
  constructor(private access: {
    load: (id: string) => Project;
    save: (project: Project, brief: Brief) => void;
    path: (id: string, ...parts: string[]) => string;
  }) {}

  read(id: string) {
    const state = this.access.load(id).brief;
    const brief = state ? this.readVersion(id, state.current_version) : null;
    return { current_version: state?.current_version ?? null, versions: state?.versions ?? [],
      brief, missing_required: briefCompleteness(brief) };
  }

  readVersion(id: string, version: number): Brief {
    const file = versionFile(version);
    if (!this.access.load(id).brief?.versions.includes(version)) throw new Error(`简报版本不存在：v${version}`);
    const value: unknown = JSON.parse(readFileSync(this.access.path(id, "brief", file), "utf8"));
    validateBrief(value);
    return value;
  }

  save(id: string, input: unknown): number {
    const project = this.access.load(id);
    validateBrief(input);
    const version = (project.brief?.versions.at(-1) ?? 0) + 1;
    const file = this.access.path(id, "brief", versionFile(version));
    mkdirSync(this.access.path(id, "brief"), { recursive: true });
    writeFileSync(file, `${JSON.stringify(input, null, 2)}\n`, { flag: "wx", mode: 0o600 });
    project.brief = { current_version: version, versions: [...project.brief?.versions ?? [], version] };
    this.access.save(project, input);
    return version;
  }
}
