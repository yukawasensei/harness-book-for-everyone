import { createHash, randomUUID } from "node:crypto";
import { lstatSync, mkdirSync, readdirSync, renameSync } from "node:fs";
import { resolve } from "node:path";
import { createTwoFilesPatch } from "diff";
import { assertId, tenantRoot } from "../project/paths.js";
import type {
  WorkspaceCheck, WorkspaceDiffVersion, WorkspaceEntry, WorkspaceErrorResponse, WorkspaceFile, WorkspaceFileEntry,
  WorkspaceDeliveryFile, WorkspaceProject, WorkspaceEvent, WorkspaceEventData,
} from "../server/protocol.js";
import { parseCompiledBoardMarkdown } from "../contracts/board-markdown.js";
import { inspect, publicCheck, renderCompiled, scopeFor, type CheckScope } from "./check.js";
import { WorkspaceHistory, optional, type PendingEvent, type Revision } from "./history.js";
import { MarkdownError, parseBoardScene } from "./markdown.js";
import { COMPILED_BOARD, Workspace, WorkspacePathError } from "./workspace.js";

export const hashText = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");

export class WorkspaceProblem extends Error {
  constructor(readonly status: number, readonly payload: WorkspaceErrorResponse) { super(payload.error); }
}
export function missing(error: string): never { throw new WorkspaceProblem(404, { code: "not_found", error }); }

type Card = Extract<WorkspaceEvent, { type: "question" | "delivery" }>;
export type ChangeSource = Pick<WorkspaceEventData["file_changed"], "actor" | "step_id"> & { run_id: string | null };
const human: ChangeSource = { actor: "user", run_id: null };
const boardInputPath = /^(?:brief\.md|story\.md|(?:script|bible|board)\/[^/]+\.md)$/;

export class ProjectWorkspace {
  readonly history: WorkspaceHistory;
  private runWrites?: { id: string; paths: Set<string> };

  constructor(readonly workspace: Workspace, readonly meta: { id: string; title: string; created_at: string; updated_at?: string },
    clean: (text: string) => string) {
    this.history = new WorkspaceHistory(workspace, clean);
  }

  get activeRun(): WorkspaceProject["active_run"] {
    const events = this.history.events;
    for (let i = events.length - 1, stopping = false; i >= 0; i--) {
      const event = events[i];
      if (event.type === "run_finished") return null;
      if (event.type === "run_stopping") stopping = true;
      if (event.type === "run_started" && event.run_id) {
        return { id: event.run_id, started_at: event.at, status: stopping ? "stopping" : "running" };
      }
    }
    return null;
  }

  detail(): WorkspaceProject {
    const edited = this.meta.updated_at ?? this.meta.created_at;
    const lastActivity = this.history.events.at(-1)?.at;
    return { ...this.meta, updated_at: lastActivity && lastActivity > edited ? lastActivity : edited,
      active_run: this.activeRun, attention: this.card?.type ?? null };
  }

  rename(title: string): WorkspaceProject {
    const meta = { ...this.meta, title, updated_at: new Date().toISOString() };
    this.workspace.writeSystem("project.json", JSON.stringify(meta));
    Object.assign(this.meta, meta);
    return this.detail();
  }

  get card(): Card | undefined {
    for (let i = this.history.events.length - 1; i >= 0; i--) {
      const event = this.history.events[i];
      if (event.type === "question" || event.type === "delivery") return event;
      if (event.type === "question_answered" || event.type === "delivery_decided" || event.type === "card_superseded") return;
    }
  }

  private visiblePath(path: string) {
    const result = this.workspace.normalize(path);
    if (!result) throw new WorkspacePathError("需要文件路径");
    return result;
  }

  private *directories(dir = ""): Generator<{ path: string; kind: "directory" | "file" }> {
    for (const { name, kind } of optional(() => this.workspace.list(dir || ".")) ?? []) {
      const path = dir ? `${dir}/${name}` : name;
      yield { path, kind };
      if (kind === "directory") yield* this.directories(path);
    }
  }

  content(path: string) { return optional(() => this.workspace.read(this.visiblePath(path))); }

  private visibleContent(path: string) {
    try { return this.content(path); }
    catch (error) {
      if (!(error instanceof WorkspacePathError)) throw error;
    }
  }

  deliveryFiles(paths: string[], runId: string | null): WorkspaceDeliveryFile[] {
    const listed = new Set(paths.map(path => this.visiblePath(path)));
    const written = this.runWrites?.id === runId ? this.runWrites.paths : new Set<string>();
    const adopted = [...this.history.snapshots.values()].at(-1)?.summary.files ?? [];
    const adoptedHashes = new Map(adopted.map(file => [file.path, file.hash]));
    return [...new Set([...listed, ...written])].map(path => {
      const hash = this.stash(this.content(path));
      if (hash === null && !written.has(path)) missing(`交稿文件不存在：${path}`);
      return {
        path, hash,
        ...(!listed.has(path) ? { auto_listed: true } : {}),
        ...(adoptedHashes.has(path) && adoptedHashes.get(path) !== hash ? { changed_since_adoption: true } : {}),
      };
    });
  }

  deliveryStoryboard(files: WorkspaceDeliveryFile[]): WorkspaceEventData["delivery"]["storyboard"] {
    const compiled = files.find(file => file.path === COMPILED_BOARD && file.hash !== null);
    const durations: number[] = [];
    if (compiled?.hash) {
      const parsed = parseCompiledBoardMarkdown(this.blob(compiled.hash));
      if (!parsed) return;
      for (const shot of parsed.board.shots) durations.push(shot.duration_s);
    } else {
      for (const { path, hash } of files) {
        const scene = /^board\/(S\d{2})\.md$/.exec(path);
        if (!scene || hash === null) continue;
        try {
          const { shots } = parseBoardScene(this.blob(hash), scene[1]);
          for (const shot of shots) {
            const duration = "duration_s" in shot ? shot.duration_s : undefined;
            if (typeof duration !== "number" || !Number.isFinite(duration)) return;
            durations.push(duration);
          }
        } catch (error) {
          if (error instanceof MarkdownError) return;
          throw error;
        }
      }
    }
    if (durations.length) return { shot_count: durations.length, duration_s: durations.reduce((sum, duration) => sum + duration, 0) };
  }

  private stash(text: string | undefined) {
    if (text === undefined) return null;
    const hash = hashText(text);
    if (optional(() => this.workspace.readSystem(`blobs/${hash}`)) === undefined) this.workspace.writeSystem(`blobs/${hash}`, text);
    return hash;
  }

  capture(): Revision {
    const files: Revision = [];
    for (const { path, kind } of this.directories()) if (kind === "file") {
      const hash = this.stash(this.visibleContent(path));
      if (hash !== null) files.push({ path, hash });
    }
    return files;
  }

  private assemblyInput(): Revision {
    return [...this.directories()].flatMap(({ kind, path }) => {
      if (kind !== "file" || !boardInputPath.test(path)) return [];
      const content = this.visibleContent(path);
      return content === undefined ? [] : [{ path, hash: hashText(content) }];
    });
  }

  stale() {
    const source = this.history.assembly;
    if (this.content(COMPILED_BOARD) === undefined) return false;
    return !source || JSON.stringify(source) !== JSON.stringify(this.assemblyInput());
  }

  private entry(path: string, content: string, check: WorkspaceCheck, stale: boolean): WorkspaceFileEntry {
    return { path, kind: "file", hash: hashText(content), read_only: this.workspace.isReadOnly(path), check, stale };
  }

  tree(): { entries: WorkspaceEntry[] } {
    const checks = inspect(this.workspace).result;
    const stale = this.stale();
    const entries: WorkspaceEntry[] = [];
    for (const { path, kind } of this.directories()) {
      if (kind === "directory") { entries.push({ path, kind }); continue; }
      const content = this.visibleContent(path);
      if (content !== undefined) entries.push(this.entry(path, content, publicCheck(scopeFor(path) ? checks : undefined, path), path === COMPILED_BOARD && stale));
    }
    return { entries };
  }

  file(rawPath: string): WorkspaceFile {
    const path = this.visiblePath(rawPath);
    const content = this.content(path);
    if (content === undefined) missing("工作区文件不存在");
    const scope = scopeFor(path);
    const check = publicCheck(scope && inspect(this.workspace, scope).result, path);
    return { ...this.entry(path, content, check, path === COMPILED_BOARD && this.stale()), content };
  }

  private checkBase(path: string, content: string | undefined, base?: string | null) {
    const current_hash = content === undefined ? null : hashText(content);
    if (base !== undefined && current_hash !== base) throw new WorkspaceProblem(409, {
      code: "version_conflict", error: "文件已变化，请刷新后重试", details: { path, current_hash },
    });
  }

  private recordChange(
    changes: Array<{ path: string; before_hash: string | null; after_hash: string | null }>,
    source: ChangeSource, assembly?: Revision,
  ) {
    const change_id = randomUUID();
    const { run_id, ...actor } = source;
    const writingRun = run_id ?? this.activeRun?.id;
    if (writingRun) {
      if (this.runWrites?.id !== writingRun) this.runWrites = { id: writingRun, paths: new Set() };
      for (const { path } of changes) this.runWrites.paths.add(path);
    }
    const events: PendingEvent[] = changes.filter(c => c.before_hash !== c.after_hash)
      .map(change => ({ type: "file_changed", run_id, data: { ...change, ...actor, change_id } }));
    const scopes = new Set(changes.map(({ path }) => scopeFor(path)).filter((scope): scope is CheckScope => Boolean(scope)));
    let check = publicCheck();
    for (const scope of scopes) {
      check = publicCheck(inspect(this.workspace, scope).result);
      events.push({ type: "validation", run_id, data: { scope, check, change_id, step_id: source.step_id } });
    }
    if (events.length || assembly) this.history.record(events, { assembly });
    return check;
  }

  save(rawPath: string, text: string, base?: string | null, source = human): WorkspaceFile {
    const path = this.visiblePath(rawPath);
    this.workspace.assertWritable(path);
    const before = this.content(path);
    this.checkBase(path, before, base);
    const before_hash = this.stash(before), after_hash = this.stash(text);
    this.workspace.write(path, text);
    const check = this.recordChange([{ path, before_hash, after_hash }], source);
    const content = this.workspace.read(path);
    return { ...this.entry(path, content, check, false), content };
  }

  edit(rawPath: string, oldText: string, newText: string, all: boolean, source: ChangeSource) {
    const path = this.visiblePath(rawPath);
    const before_hash = this.stash(this.content(path));
    const count = this.workspace.edit(path, oldText, newText, all);
    const after_hash = this.stash(this.workspace.read(path));
    return { count, check: this.recordChange([{ path, before_hash, after_hash }], source) };
  }

  delete(rawPath: string, base?: string, source = human) {
    const path = this.visiblePath(rawPath);
    this.workspace.assertWritable(path);
    const before = this.content(path);
    this.checkBase(path, before, base);
    if (before === undefined) missing("工作区文件不存在");
    const before_hash = this.stash(before);
    this.workspace.delete(path);
    return { path, check: this.recordChange([{ path, before_hash, after_hash: null }], source) };
  }

  move(rawFrom: string, rawTo: string, base: string) {
    const from = this.visiblePath(rawFrom), to = this.visiblePath(rawTo);
    this.workspace.assertWritable(from);
    this.workspace.assertWritable(to);
    const before = this.content(from);
    this.checkBase(from, before, base);
    if (before === undefined) missing("工作区文件不存在");
    const target = this.content(to);
    if (target !== undefined) throw new WorkspaceProblem(409, {
      code: "destination_exists", error: "移动目标已存在", details: { path: to, current_hash: hashText(target) },
    });
    const hash = this.stash(before);
    this.workspace.move(from, to);
    this.recordChange([{ path: from, before_hash: hash, after_hash: null },
      { path: to, before_hash: null, after_hash: hash }], human);
    return { from, file: this.file(to) };
  }

  check(scope: CheckScope, source: ChangeSource) {
    const check = publicCheck(inspect(this.workspace, scope).result);
    this.history.publish({ type: "validation", run_id: source.run_id, data: { scope, check, step_id: source.step_id } });
    return check;
  }

  assemble(source: ChangeSource = { actor: "system", run_id: null }) {
    const { result, board, story } = inspect(this.workspace);
    const check = publicCheck(result);
    if (!result.ok || !board || !story) {
      this.history.publish({ type: "validation", run_id: source.run_id, data: { scope: "all", check, step_id: source.step_id } });
      return { file: null, check };
    }
    const assembly = this.assemblyInput();
    const path = COMPILED_BOARD, content = renderCompiled(story.title, board);
    const before_hash = this.stash(this.content(path)), after_hash = this.stash(content);
    this.workspace.writeCompiled(content);
    this.recordChange([{ path, before_hash, after_hash }], { ...source, actor: "system" }, assembly);
    return { file: { ...this.entry(path, content, check, false), content }, check };
  }

  adopt(id: string, force?: true) {
    const existing = [...this.history.snapshots.values()].find(snapshot => snapshot.summary.delivery_id === id);
    if (existing) return { status: 200, snapshot: existing.summary };
    if (this.activeRun) throw new WorkspaceProblem(409, { code: "run_busy", error: "项目正在运行，请等待或停止" });
    const card = this.card;
    if (card?.type !== "delivery" || card.data.id !== id) throw new WorkspaceProblem(409, { error: "交稿已处理或已替换", code: "card_closed" });
    const changed = card.data.files.flatMap(file => {
      const text = this.content(file.path);
      const current_hash = text === undefined ? null : hashText(text);
      return current_hash === file.hash ? [] : [{ path: file.path, current_hash }];
    });
    if (changed.length && !force) throw new WorkspaceProblem(409, {
      code: "version_conflict", error: "交稿后有改动，请核对再采用", details: { changed },
    });
    const snapshot = this.history.newSnapshot(id, this.capture(), changed, this.stale());
    const { next_step } = card.data;
    this.history.record([{ type: "delivery_decided", run_id: card.run_id,
      data: { id, decision: "adopted", snapshot_id: snapshot.summary.id, ...(next_step ? { next_step } : {}) } }], { snapshot });
    return { status: 201, snapshot: snapshot.summary };
  }

  snapshots() {
    return { snapshots: [...this.history.snapshots.values()].reverse().map(({ summary }) => summary) };
  }

  private snapshot(id: string) {
    const snapshot = this.history.snapshots.get(id);
    if (!snapshot) missing("快照不存在");
    return snapshot;
  }

  private blob(hash: string) { return this.workspace.readSystem(`blobs/${hash}`); }

  private versionHash(path: string, version: WorkspaceDiffVersion): string | null {
    if (version === "workspace") {
      const content = this.content(path);
      return content === undefined ? null : hashText(content);
    }
    if (version.startsWith("snapshot:")) {
      return this.snapshot(version.slice(9)).summary.files.find(file => file.path === path)?.hash ?? null;
    }
    if (version.startsWith("change:")) {
      const [, id, side] = version.split(":");
      const event = this.history.events.find(event => event.type === "file_changed" && event.data.change_id === id && event.data.path === path);
      if (event?.type !== "file_changed") missing("改动记录不存在");
      return side === "before" ? event.data.before_hash : event.data.after_hash;
    }
    const files = this.history.versions.get(version);
    if (!files) missing("运行版本不存在或运行尚未结束");
    return files.find(file => file.path === path)?.hash ?? null;
  }

  diff(rawPath: string, base: WorkspaceDiffVersion, target: WorkspaceDiffVersion) {
    const path = this.visiblePath(rawPath);
    // Reject an unsafe live path even when both endpoints refer to historical content.
    const current = this.content(path);
    const before_hash = this.versionHash(path, base), after_hash = this.versionHash(path, target);
    if (before_hash === null && after_hash === null) missing("两个版本均无此文件");
    const before = before_hash === null ? "" : base === "workspace" ? current! : this.blob(before_hash);
    const after = after_hash === null ? "" : target === "workspace" ? current! : this.blob(after_hash);
    return { path, before_hash, after_hash, patch: before_hash === after_hash ? "" : createTwoFilesPatch(
      before_hash === null ? "/dev/null" : `a/${path}`, after_hash === null ? "/dev/null" : `b/${path}`, before, after,
    ) };
  }

  restore(id: string, rawPath: string, base: string | null) {
    const path = this.visiblePath(rawPath);
    this.workspace.assertWritable(path);
    const version = this.snapshot(id).summary.files.find(file => file.path === path);
    if (!version) missing("快照中没有此文件");
    return this.save(path, this.blob(version.hash), base);
  }

  exportBoard(id?: string) {
    let content: string | undefined;
    let stale: boolean;
    if (id) {
      const snapshot = this.snapshot(id);
      const file = snapshot.summary.files.find(file => file.path === COMPILED_BOARD);
      content = file && this.blob(file.hash);
      stale = snapshot.stale;
    } else {
      content = this.content(COMPILED_BOARD);
      stale = this.stale();
    }
    if (content === undefined) missing("分镜板尚未拼装");
    return { content, stale };
  }
}

export class WorkspaceProjects {
  readonly directory: string;
  private readonly base: string;
  private readonly loaded = new Map<string, ProjectWorkspace>();

  constructor(root: string, private clean: (text: string) => string, private tenant?: string) {
    this.base = resolve(root, "projects");
    if (tenant) assertId(tenant);
    this.guardDirectory();
    this.directory = tenant ? tenantRoot(root, tenant) : this.base;
    mkdirSync(this.directory, { recursive: true, mode: 0o700 });
  }

  private guardDirectory() {
    const stat = optional(() => lstatSync(this.base));
    if (stat && !stat.isDirectory()) throw new WorkspacePathError("项目根目录不可为链接");
    if (this.tenant) {
      const tenantDir = resolve(this.base, this.tenant);
      const tenantStat = optional(() => lstatSync(tenantDir));
      if (tenantStat && !tenantStat.isDirectory()) throw new WorkspacePathError("租户目录不可为链接");
    }
  }

  create(title: string) {
    this.guardDirectory();
    const id = randomUUID();
    const path = resolve(this.directory, id);
    mkdirSync(path, { mode: 0o700 });
    const workspace = new Workspace(path);
    workspace.write("brief.md", "---\nsources: {}\n---\n\n");
    const meta = { id, title, created_at: new Date().toISOString() };
    workspace.writeSystem("project.json", JSON.stringify(meta));
    const project = new ProjectWorkspace(workspace, meta, this.clean);
    this.loaded.set(id, project);
    return project;
  }

  get(id: string) {
    this.guardDirectory();
    try { assertId(id); }
    catch { throw new WorkspacePathError("项目 ID 不合规"); }
    const dir = resolve(this.directory, id);
    const stat = optional(() => lstatSync(dir));
    if (!stat) missing("项目不存在");
    if (!stat.isDirectory()) throw new WorkspacePathError("项目目录不可为链接");
    const prior = this.loaded.get(id);
    if (prior) return prior;
    const workspace = new Workspace(dir);
    const text = optional(() => workspace.readSystem("project.json"));
    if (!text) missing("工作区项目不存在，旧项目可用迁移命令转换");
    const project = new ProjectWorkspace(workspace, JSON.parse(text), this.clean);
    const active = project.activeRun;
    if (active) project.history.record([{ type: "run_finished", run_id: active.id,
      data: { stop_reason: "interrupted", duration_ms: Math.max(0, Date.now() - Date.parse(active.started_at)), turns: 0 } }],
    { revision: { id: active.id, side: "after", files: project.capture() } });
    this.loaded.set(id, project);
    return project;
  }

  archive(id: string) {
    const project = this.get(id);
    if (project.activeRun) throw new WorkspaceProblem(409, { code: "run_busy", error: "项目正在运行，请等待或停止" });
    const trash = resolve(this.directory, ".trash");
    const stat = optional(() => lstatSync(trash));
    if (stat && !stat.isDirectory()) throw new WorkspacePathError("归档目录不可为链接或文件");
    mkdirSync(trash, { recursive: true, mode: 0o700 });
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    renameSync(project.workspace.root, resolve(trash, `${id}-${timestamp}`));
    this.loaded.delete(id);
  }

  list() {
    this.guardDirectory();
    return readdirSync(this.directory, { withFileTypes: true }).flatMap(entry => {
      if (!entry.isDirectory() || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(entry.name)) return [];
      try { return [this.get(entry.name).detail()]; }
      catch (error) { if (error instanceof WorkspaceProblem && error.status === 404) return []; throw error; }
    }).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }
}
