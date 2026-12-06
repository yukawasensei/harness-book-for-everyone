import { lstatSync, mkdirSync, renameSync } from "node:fs";
import { resolve } from "node:path";
import { STAGES, validateArtifact, type Artifacts } from "../contracts/index.js";
import { type StoredBrief, validateBrief } from "../contracts/brief.js";
import { assertId } from "../project/paths.js";
import { Workspace, WorkspacePathError } from "./workspace.js";
import { optional } from "./history.js";
import { artifactFiles, briefMarkdown } from "./render.js";
import { ProjectWorkspace, WorkspaceProjects } from "./project.js";

interface LegacyVersionList { versions: number[]; current_version?: number }
interface LegacyProject {
  id: string;
  title: string;
  format_version: number;
  stages: Partial<Record<keyof Artifacts, LegacyVersionList>>;
  brief?: LegacyVersionList;
}

const originalPaths = [
  "project.json", "artifacts", "brief", "directions", "diagnoses", "sessions", "staging", "threads",
  "audit.jsonl", "conversation.jsonl", "run-lock.json", "project.json.tmp", "run-lock.json.tmp",
];
interface Migration {
  meta: { id: string; title: string; created_at: string };
  files: Record<string, string>;
  originals: string[];
  skipped: string[];
}

function latest<T>(workspace: Workspace, dir: string, index: LegacyVersionList | undefined, validate: (value: T) => void, skipped: string[]) {
  const versions = [...new Set([index?.current_version, ...(index?.versions ?? [])])]
    .filter((v): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0).sort((a, b) => b - a);
  for (const version of versions) {
    const path = `${dir}/v${version}.json`;
    try {
      const value = JSON.parse(workspace.read(path)) as T;
      validate(value);
      return value;
    } catch (error) {
      if (error instanceof WorkspacePathError) throw error;
      skipped.push(path);
    }
  }
}

function plan(workspace: Workspace, id: string): Migration {
  const legacy = JSON.parse(workspace.read("project.json")) as LegacyProject;
  if (legacy.id !== id || typeof legacy.title !== "string" || legacy.format_version !== 2 || !legacy.stages)
    throw new Error("旧项目不是可识别的四工序 JSON 格式");
  const skipped: string[] = [];
  const brief = latest<StoredBrief>(workspace, "brief", legacy.brief, validateBrief, skipped);
  const drafts = Object.fromEntries(STAGES.map(stage => [
    stage, latest(workspace, `artifacts/${stage}`, legacy.stages[stage], value => validateArtifact(stage, value), skipped),
  ])) as Partial<Artifacts>;
  const files = { "brief.md": briefMarkdown(brief ?? { sources: {} }), ...artifactFiles(drafts) };
  for (const path of Object.keys(files)) if (optional(() => workspace.read(path)) !== undefined)
    throw new Error(`目标工作区已有文件，迁移已停止：${path}`);
  const originals = originalPaths.filter(path => optional(() => lstatSync(resolve(workspace.root, path))) !== undefined);
  return { meta: { id, title: legacy.title, created_at: lstatSync(resolve(workspace.root, "project.json")).birthtime.toISOString() },
    files, skipped, originals };
}

export function migrateLegacy(root: string, id: string, tenant?: string) {
  assertId(id);
  const projects = new WorkspaceProjects(root, value => value, tenant);
  const workspace = new Workspace(resolve(projects.directory, id));
  if (optional(() => workspace.readSystem("project.json")) !== undefined) return { id, already_migrated: true };
  const previous = optional(() => workspace.readSystem("migration.json"));
  const migration: Migration = previous === undefined ? plan(workspace, id) : JSON.parse(previous);
  if (previous === undefined) workspace.writeSystem("migration.json", JSON.stringify(migration));
  // Workspace writes and archive renames are individually atomic. The manifest lets interrupted runs resume.
  for (const [path, content] of Object.entries(migration.files)) {
    const existing = optional(() => workspace.read(path));
    if (existing === undefined) workspace.write(path, content);
    else if (existing !== content) throw new Error(`已写入的迁移文件又被修改：${path}`);
  }
  const archive = workspace.systemPath("legacy", true);
  mkdirSync(archive, { mode: 0o700, recursive: true });
  for (const path of migration.originals) {
    const source = resolve(workspace.root, path);
    const target = workspace.systemPath(`legacy/${path}`);
    const archived = optional(() => lstatSync(target));
    const present = optional(() => lstatSync(source));
    if (archived && present) throw new Error(`归档路径冲突：${path}`);
    if (!archived && !present) throw new Error(`缺少待归档原文件：${path}`);
    if (present?.isSymbolicLink()) throw new WorkspacePathError("迁移源不可为链接");
    if (present) renameSync(source, target);
  }
  const project = new ProjectWorkspace(workspace, migration.meta, text => text);
  const { check } = project.assemble();
  workspace.writeSystem("project.json", JSON.stringify(migration.meta));
  return { id, already_migrated: false, skipped: migration.skipped, validation: check };
}
