import { randomUUID } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseStage, type Stage } from "../contracts/index.js";
import { initialWorkflow, reviewOf } from "../workflow/index.js";
import { PROJECT_FORMAT, ProjectFormatUnsupported, validateProjectFormat } from "./format.js";
import { assertId, containedPath, tenantRoot, versionFile } from "./paths.js";
import { ProjectThreads } from "./threads.js";
import type { Project } from "./store.js";
import type { TimelineItem } from "../server/protocol.js";
import { projectUpdatedAt } from "./file-times.js";

/** 项目文件与元数据持久化；业务校验留在 ProjectStore。 */
export class ProjectFiles {
  readonly root: string;
  readonly threads = new ProjectThreads(id => { this.load(id); return this.projectDir(id); }, id => this.readConversation(id));
  constructor(private packageRoot: string, readonly userId?: string) {
    const projects = resolve(packageRoot, "projects");
    if (userId !== undefined) assertId(userId);
    this.root = userId === undefined ? projects : tenantRoot(packageRoot, userId);
  }

  protected path(id: string, ...parts: string[]): string {
    assertId(id);
    if (this.userId !== undefined) tenantRoot(this.packageRoot, this.userId);
    return containedPath(this.root, id, ...parts);
  }

  projectDir(id: string): string {
    assertId(id);
    return this.path(id);
  }

  create(title: string): Project {
    if (!title.trim()) throw new Error("项目标题不能为空");
    const project: Project = { format_version: PROJECT_FORMAT, id: randomUUID(), title: title.trim(), stages: initialWorkflow() };
    mkdirSync(this.projectDir(project.id), { recursive: true });
    this.save(project);
    this.threads.initialize(project.id);
    return project;
  }

  list(): Project[] {
    if (this.userId !== undefined) tenantRoot(this.packageRoot, this.userId);
    let entries;
    try { entries = readdirSync(this.root, { withFileTypes: true }); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
    const projects: Project[] = [];
    for (const entry of entries) {
      if (this.userId !== undefined && ["quota.json", "quota.json.tmp", "quota-audit.jsonl"].includes(entry.name)) continue;
      try {
        if (!entry.isDirectory()) throw new Error("非项目目录");
        if (this.userId === undefined) {
          const directory = this.projectDir(entry.name);
          // local 与 hosted 共用 projects 根；用户分区不是损坏的本机项目。
          if (!existsSync(containedPath(directory, "project.json")) && (
            existsSync(containedPath(directory, "quota.json")) || readdirSync(directory, { withFileTypes: true }).some(child =>
              child.isDirectory() && existsSync(containedPath(directory, child.name, "project.json")))
          )) continue;
        }
        const project = this.load(entry.name); // 复用 ID 与 project.json 检查。
        if (project.id !== entry.name) throw new Error("项目 ID 与目录不一致");
        projects.push(project);
      } catch (error) {
        if (error instanceof ProjectFormatUnsupported) {
          console.warn(`跳过不兼容项目条目 ${JSON.stringify(entry.name)}：PROJECT_FORMAT_UNSUPPORTED`);
          continue;
        }
        // 不输出异常原文或文件内容；名称转义，保证每个跳过项仅记一行。
        console.warn(`跳过无效项目条目 ${JSON.stringify(entry.name)}：不是可读取的项目目录`);
      }
    }
    return projects;
  }

  load(id: string): Project {
    const file = this.path(id, "project.json");
    try {
      const project: unknown = JSON.parse(readFileSync(file, "utf8"));
      validateProjectFormat(project);
      if (project.id !== id) throw new Error("项目 ID 与目录不一致");
      // 同格式项目曾保存的设置不再影响策略，也不进入 DTO 或后续保存。
      Reflect.deleteProperty(project, "autopilot");
      for (const state of Object.values(project.stages)) {
        for (const version of state.versions) (state.reviews ??= {})[version] ??= reviewOf(state, version);
      }
      return project;
    }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new Error(`项目不存在：${id}`, { cause: error });
      throw error;
    }
  }

  protected save(project: Project): void {
    const target = this.path(project.id, "project.json");
    const temp = this.path(project.id, "project.json.tmp");
    writeFileSync(temp, `${JSON.stringify(project, null, 2)}\n`, { mode: 0o600 });
    renameSync(temp, target);
  }

  readConversation(id: string): TimelineItem[] | null {
    this.load(id);
    try { return readFileSync(this.path(id, "conversation.jsonl"), "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line) as TimelineItem); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error; }
  }

  appendConversation(id: string, items: TimelineItem[]): void {
    this.load(id);
    appendFileSync(this.path(id, "conversation.jsonl"), items.length ? items.map(item => JSON.stringify(item)).join("\n") + "\n" : "", { mode: 0o600 });
  }

  readAudit(id: string): Record<string, unknown>[] {
    this.load(id);
    try { return readFileSync(this.path(id, "audit.jsonl"), "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line)); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
  }

  versionTimestamp(id: string, stage: Stage, version: number): string {
    return statSync(this.artifactPath(id, stage, version)).mtime.toISOString();
  }

  readSessions(id: string): Record<string, unknown>[][] {
    this.load(id);
    let names: string[];
    try { names = readdirSync(this.path(id, "sessions")).filter(name => name.endsWith(".jsonl")).sort(); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
    return names.map(name => {
      const text = readFileSync(this.path(id, "sessions", name), "utf8");
      // SDK 正在追加的最后半行尚未成为记录，下次读取时补上。
      return text.slice(0, text.lastIndexOf("\n") + 1).split("\n").filter(Boolean).map(line => JSON.parse(line));
    });
  }

  artifactPath(id: string, stage: Stage, version: number): string {
    parseStage(stage);
    return this.path(id, "artifacts", stage, versionFile(version));
  }

  auditAction(id: string, action: string, details: Record<string, unknown>) {
    appendFileSync(this.path(id, "audit.jsonl"), JSON.stringify({ actor: this.userId ?? "local", action, at: new Date().toISOString(), ...details }) + "\n", { mode: 0o600 });
  }

  sessionDir(id: string): string {
    this.load(id);
    const dir = this.path(id, "sessions");
    mkdirSync(dir, { recursive: true });
    return dir;
  }

  updatedAt(id: string) { return projectUpdatedAt(this, id); }
}
