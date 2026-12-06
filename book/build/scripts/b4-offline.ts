import assert from "node:assert/strict";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createLocalServer } from "../src/server/index.js";
import type { WorkspaceEvent } from "../src/server/protocol.js";
import { endpoints } from "../web/src/lib/api/endpoints.js";
import { workspaceChatApi as chat } from "../web/src/lib/api/workspace-chat.js";
import { connectWorkspaceEvents } from "../web/src/lib/api/workspace-sse.js";
import * as files from "../web/src/lib/api/workspace-files.js";
import { parseBoardSceneMarkdown } from "../web/src/features/artifacts/lib/markdown-domain.js";

const evidence = resolve(import.meta.dirname, "../evals/runs/local/b4-integrate");
mkdirSync(evidence, { recursive: true });
const root = mkdtempSync(join(evidence, ".offline-"));
const app = createLocalServer({ root, demo: true, hosting: { mode: "local" } });
const nativeFetch = globalThis.fetch;
const httpLog = join(evidence, "http.jsonl");
const eventLog = join(evidence, "sse.jsonl");
const events: WorkspaceEvent[] = [];
let live = false;
let feed: ReturnType<typeof connectWorkspaceEvents> | undefined;
const record = (path: string, value: object) => appendFileSync(path, JSON.stringify(value) + "\n");
const success = (step: string, details: object = {}) => console.log(JSON.stringify({ step, ...details }));

async function until<T>(read: () => T | undefined, label: string): Promise<T> {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    const value = read();
    if (value !== undefined) return value;
    await delay(10);
  }
  throw new Error(`等待超时：${label}`);
}

async function runEvent(
  runId: string, reason: "waiting_for_user" | "awaiting_review",
  kind: "question",
): Promise<Extract<WorkspaceEvent, { type: "question" }>>;
async function runEvent(
  runId: string, reason: "waiting_for_user" | "awaiting_review",
  kind: "delivery",
): Promise<Extract<WorkspaceEvent, { type: "delivery" }>>;
async function runEvent(runId: string, reason: "waiting_for_user" | "awaiting_review", kind: "question" | "delivery") {
  const finished = await until(() => events.find(event => event.run_id === runId && event.type === "run_finished"), runId);
  assert.equal(finished.type, "run_finished");
  assert.equal(finished.data.stop_reason, reason, JSON.stringify(events.filter(event => event.run_id === runId && event.type === "error")));
  const card = events.find(event => event.run_id === runId && event.type === kind);
  assert.ok(card && (card.type === "question" || card.type === "delivery"), kind);
  success("SSE run_finished", { runId, seq: finished.seq, ...finished.data });
  return card;
}

try {
  writeFileSync(httpLog, "");
  writeFileSync(eventLog, "");
  const origin = await app.listen(0);
  // Use the production Web clients. The wrapper only supplies the browser's implied origin and logs real responses.
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input), origin);
    assert.equal(url.origin, origin);
    const response = await nativeFetch(url, { ...init, signal: init?.signal ?? AbortSignal.timeout(8000) });
    record(httpLog, { method: init?.method ?? "GET", path: url.pathname + url.search, status: response.status,
      content_type: response.headers.get("content-type"), last_event_id: new Headers(init?.headers).get("last-event-id") });
    return response;
  };

  const config = await endpoints.config();
  assert.equal(config.mode, "demo");
  assert.equal((await chat.listSkills()).skills.length, 6);
  success("启动离线演示", { origin, model: config.model });

  const { id } = await chat.createProject({ title: "B4 离线走查" });
  assert.equal((await chat.getProject(id)).attention, null);
  await files.getWorkspaceFile(id, "brief.md");
  success("建项目", { id });

  feed = connectWorkspaceEvents(id, {
    onSnapshot(snapshot) { assert.equal(snapshot.cursor, 0); },
    onEvent(event) {
      events.push(event);
      record(eventLog, event);
    },
    onConnection(status) { live = status === "live"; },
    onError(error) { record(httpLog, { sse_error: String(error) }); },
  });
  await until(() => live ? true : undefined, "SSE 连接");
  const idea = await chat.sendMessage(id, { text: "拍一部末班车短片", request_id: "b4-idea", refs: ["brief.md"] });
  const question = await runEvent(idea.run_id, "waiting_for_user", "question");
  assert.equal((await chat.listProjects())[0].attention, "question");
  success("发想法并收到方向提问", { id: question.data.id, options: question.data.options.length });

  const answer = await chat.answerQuestion(id, question.data.id, { option_id: question.data.options[0].id, request_id: "b4-answer" });
  const delivery = await runEvent(answer.run_id, "awaiting_review", "delivery");
  assert.equal((await chat.listProjects())[0].attention, "delivery");
  const boardScene = await files.getWorkspaceFile(id, "board/S01.md");
  assert.ok(parseBoardSceneMarkdown(boardScene.content, "S01")?.shots.length);
  assert.ok(delivery.data.files.some(file => file.path === "board/compiled/storyboard.md"));
  success("回答方向提问并收到交稿", { id: delivery.data.id, file_count: delivery.data.files.length });

  const records = await endpoints.runRecords.list(id);
  assert.equal(records.records.find(item => item.id === answer.run_id)?.stop_reason, "awaiting_review");
  const trace = await endpoints.runRecords.get(id, answer.run_id);
  assert.ok(trace.events.some(row => row.event?.type === "run_start" && row.event.model === "offline-script"));
  assert.ok(trace.events.some(row => row.event?.type === "run_end" && row.event.stop_reason === "awaiting_review"));
  writeFileSync(join(evidence, "run-record.json"), JSON.stringify(trace, null, 2) + "\n");

  const snapshot = await chat.adoptDelivery(id, delivery.data.id, {});
  assert.equal((await files.listSnapshots(id)).snapshots[0].id, snapshot.id);
  assert.equal((await chat.listProjects())[0].attention, null);
  success("采用并生成快照", { id: snapshot.id, file_count: snapshot.files.length });

  const original = await files.getWorkspaceFile(id, "story.md");
  const saved = await files.saveWorkspaceFile(id, {
    path: original.path, base_hash: original.hash, content: original.content.trimEnd() + "\n\n人工补写：站台灯亮了。\n",
  });
  assert.notEqual(saved.hash, original.hash);
  assert.equal(saved.check.status, "ok");
  await assert.rejects(
    files.saveWorkspaceFile(id, { path: original.path, base_hash: original.hash, content: "过期版本" }),
    error => files.isVersionConflict(error) && error.details.current_hash === saved.hash,
  );
  assert.equal((await files.getWorkspaceFile(id, original.path)).hash, saved.hash);
  const compiled = (await files.listWorkspaceFiles(id)).entries.find(entry => entry.path === "board/compiled/storyboard.md");
  assert.ok(compiled?.kind === "file" && compiled.stale);
  success("人工保存与版本冲突", { hash: saved.hash, conflict: "409 version_conflict" });

  const baseNote = await files.saveWorkspaceFile(id, { path: "notes/草稿.md", base_hash: null, content: "走查备注" });
  const moved = await files.moveWorkspaceFile(id, { from: baseNote.path, to: "notes/复核.md", base_hash: baseNote.hash });
  assert.equal(moved.file.path, "notes/复核.md");
  assert.equal(moved.file.hash, baseNote.hash);
  await assert.rejects(files.getWorkspaceFile(id, baseNote.path), { status: 404 });
  assert.equal((await files.deleteWorkspaceFile(id, { path: moved.file.path, base_hash: moved.file.hash })).path, moved.file.path);
  success("文件改名", { from: baseNote.path, to: moved.file.path });

  const diff = await files.getFileDiff(id, { path: original.path, base: `snapshot:${snapshot.id}`, target: "workspace" });
  assert.match(diff.patch, /^\+人工补写：站台灯亮了。$/m);
  assert.equal(diff.before_hash, original.hash);
  assert.equal(diff.after_hash, saved.hash);
  writeFileSync(join(evidence, "story.diff"), diff.patch);
  success("快照与工作区 diff");

  const restored = await files.restoreSnapshotFile(id, snapshot.id, { path: original.path, base_hash: saved.hash });
  assert.equal(restored.hash, original.hash);
  assert.equal(restored.content, original.content);
  assert.equal(restored.check.status, "ok");
  success("单文件快照恢复", { hash: restored.hash });

  const rename = await chat.sendMessage(id, { text: "把林宁改成叶澄", request_id: "b4-character-rename" });
  await runEvent(rename.run_id, "awaiting_review", "delivery");
  assert.match((await files.getWorkspaceFile(id, original.path)).content, /叶澄/);
  success("同一会话改主角名");

  const assembled = await files.assembleBoard(id);
  assert.equal(assembled.check.status, "ok");
  assert.ok(assembled.file?.read_only);
  assert.equal(assembled.file.stale, false);
  success("拼装", { path: assembled.file.path, hash: assembled.file.hash });

  const exported = await files.exportBoard(id);
  assert.equal(exported.filename, "storyboard.md");
  assert.equal(exported.stale, false);
  assert.equal(exported.body, assembled.file.content);
  assert.match(exported.body, /叶澄/);
  const archivedBoard = await files.exportBoard(id, snapshot.id);
  assert.match(archivedBoard.body, /林宁/);
  writeFileSync(join(evidence, exported.filename), exported.body);
  success("工作区与快照导出", { filename: exported.filename, bytes: Buffer.byteLength(exported.body) });

  const last = events.at(-1);
  assert.ok(last && last.seq > 1);
  for (const [index, event] of events.entries()) assert.equal(event.seq, index + 1);
  const resumed = await fetch(`/api/projects/${id}/events?after=0`, {
    headers: { "Last-Event-ID": String(last.seq - 1) }, signal: AbortSignal.timeout(8000),
  });
  assert.equal(resumed.status, 200);
  const reader = resumed.body!.getReader();
  try {
    const { value } = await reader.read();
    assert.match(new TextDecoder().decode(value), new RegExp(`^id: ${last.seq}\\n`));
  } finally {
    await reader.cancel();
  }
  success("SSE 游标续接", { received: events.length, resumed_seq: last.seq });

  const title = "B4 已验收";
  assert.equal((await chat.renameProject(id, title)).title, title);
  assert.equal((await chat.getProject(id)).title, title);
  await chat.deleteProject(id);
  await assert.rejects(chat.getProject(id), { status: 404 });
  assert.equal((await chat.listProjects()).length, 0);
  const trash = join(root, "projects", ".trash");
  const archived = readdirSync(trash).find(name => name.startsWith(id + "-"));
  assert.ok(archived && existsSync(join(trash, archived, ".reelloom", "project.json")));
  success("项目改名与软删", { archived, delete_status: 204, subsequent_get: 404 });
} finally {
  feed?.close();
  globalThis.fetch = nativeFetch;
  await app.close();
  rmSync(root, { recursive: true, force: true });
}
