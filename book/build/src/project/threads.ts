import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { assertId, containedPath } from "./paths.js";
import type { TimelineItem } from "../server/protocol.js";

export const DEFAULT_THREAD_ID = "main";
export interface ThreadSummary { id: string; title: string; created_at: string; updated_at: string }
interface ThreadRecord extends ThreadSummary { auto_title: boolean; materialized?: boolean }
const titleOf = (text: string) => Array.from(text.trim()).slice(0, 20).join("");
function titleInput(value: string) {
  if (typeof value !== "string" || !value.trim() || Array.from(value.trim()).length > 200) throw new Error("会话标题需为 1–200 字文本");
  return value.trim();
}

/** 每项目一份索引；旧 conversation 仅作为 main 的只读前缀，新条目写入 threads。 */
export class ProjectThreads {
  constructor(private directory: (id: string) => string, private legacy: (id: string) => TimelineItem[] | null) {}

  private path(id: string, ...parts: string[]) { return containedPath(this.directory(id), "threads", ...parts); }

  private records(id: string): ThreadRecord[] {
    try { return JSON.parse(readFileSync(this.path(id, "index.json"), "utf8")) as ThreadRecord[]; }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
    const created = statSync(containedPath(this.directory(id), "project.json")).mtime.toISOString();
    let updated = created, hasLegacy = false;
    try {
      updated = statSync(containedPath(this.directory(id), "conversation.jsonl")).mtime.toISOString();
      hasLegacy = true;
    } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
    return [{ id: DEFAULT_THREAD_ID, title: "主线", created_at: created, updated_at: updated, auto_title: !hasLegacy }];
  }

  private save(id: string, rows: ThreadRecord[]) {
    mkdirSync(this.path(id), { recursive: true });
    writeFileSync(this.path(id, "index.json.tmp"), JSON.stringify(rows, null, 2) + "\n", { mode: 0o600 });
    renameSync(this.path(id, "index.json.tmp"), this.path(id, "index.json"));
  }

  list(id: string): ThreadSummary[] { return this.records(id).map(({ auto_title: _auto, materialized: _materialized, ...row }) => row); }

  get(id: string, threadId = DEFAULT_THREAD_ID): ThreadSummary {
    assertId(threadId);
    const row = this.list(id).find(row => row.id === threadId);
    if (!row) throw new Error("会话不存在");
    return row;
  }

  initialize(id: string) {
    this.save(id, this.records(id));
    appendFileSync(this.path(id, `${DEFAULT_THREAD_ID}.jsonl`), "", { mode: 0o600 });
  }

  create(id: string, title?: string): ThreadSummary {
    const rows = this.records(id), at = new Date().toISOString();
    const row: ThreadRecord = { id: randomUUID(), title: title === undefined ? "新会话" : titleInput(title), created_at: at, updated_at: at, auto_title: title === undefined };
    // 先创建空时间线，索引不会指向尚不存在的文件。
    mkdirSync(this.path(id), { recursive: true });
    writeFileSync(this.path(id, `${row.id}.jsonl`), "", { flag: "wx", mode: 0o600 });
    rows.push(row); this.save(id, rows);
    return this.get(id, row.id);
  }

  rename(id: string, threadId: string, title: string): ThreadSummary {
    const clean = titleInput(title);
    this.get(id, threadId);
    const rows = this.records(id), row = rows.find(row => row.id === threadId)!;
    row.title = clean; row.auto_title = false; row.updated_at = new Date().toISOString();
    this.save(id, rows); return this.get(id, threadId);
  }

  read(id: string, threadId = DEFAULT_THREAD_ID): TimelineItem[] | null {
    this.get(id, threadId);
    const prefix = threadId === DEFAULT_THREAD_ID ? this.legacy(id) : null;
    try {
      const rows = readFileSync(this.path(id, `${threadId}.jsonl`), "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line) as TimelineItem);
      if (threadId === DEFAULT_THREAD_ID && prefix === null && !rows.length && !this.records(id).find(row => row.id === threadId)?.materialized) return null;
      return [...prefix ?? [], ...rows];
    } catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return prefix; throw error; }
  }

  append(id: string, threadId: string, items: TimelineItem[]) {
    this.get(id, threadId);
    const rows = this.records(id), row = rows.find(row => row.id === threadId)!;
    const firstUser = items.find(item => item.kind === "user_message");
    if (row.auto_title && firstUser?.kind === "user_message") { row.title = titleOf(firstUser.text); row.auto_title = false; }
    row.materialized = true;
    if (items.length) row.updated_at = new Date(Math.max(Date.parse(row.updated_at), Date.now(), ...items.map(item => Date.parse(item.at)))).toISOString();
    mkdirSync(this.path(id), { recursive: true });
    appendFileSync(this.path(id, `${threadId}.jsonl`), items.length ? items.map(item => JSON.stringify(item)).join("\n") + "\n" : "", { mode: 0o600 });
    this.save(id, rows);
  }
}
