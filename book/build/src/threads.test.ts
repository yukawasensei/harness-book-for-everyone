import assert from "node:assert/strict";
import { existsSync, readFileSync, renameSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { test, type TestContext } from "node:test";
import { createLocalServer } from "./server/index.js";
import { createStageSession } from "./agent/session.js";
import { ProjectStore } from "./project/store.js";
import { fixture, packageRoot, sample } from "./testing/fixtures.js";
import { fakeStream, type Turn } from "./testing/fake-model.js";
import type { SessionFactory } from "./server/runs.js";
import type { ProjectDetail, TimelineResponse } from "./server/protocol.js";

test("会话索引：旧主线只读、新建默认会话、改名边界、重启与权限", () => {
  const f = fixture(), id = f.project.id, dir = f.store.projectDir(id);
  try {
    // 模拟升级前只有 project.json 和 conversation.jsonl 的项目。
    if (existsSync(join(dir, "threads"))) renameSync(join(dir, "threads"), join(dir, "saved-threads"));
    const old = JSON.stringify({ id: "old", at: "2026-01-01T00:00:00.000Z", kind: "user_message", text: "旧对话" }) + "\n";
    writeFileSync(join(dir, "conversation.jsonl"), old, { mode: 0o600 });
    const before = statSync(join(dir, "conversation.jsonl")).mtimeMs;
    assert.deepEqual(f.store.threads.list(id).map(t => [t.id, t.title]), [["main", "主线"]]);
    assert.equal(existsSync(join(dir, "threads")), false);
    const thread = f.store.threads.create(id);
    assert.equal(thread.title, "新会话");
    assert.equal(f.store.threads.rename(id, thread.id, "  另一种思路  ").title, "另一种思路");
    assert.throws(() => f.store.threads.rename(id, thread.id, "  "));
    assert.throws(() => f.store.threads.rename(id, thread.id, "字".repeat(201)));
    assert.throws(() => f.store.threads.get(id, "../escape"));
    assert.throws(() => f.store.threads.get(id, "unknown"));
    assert.equal(new ProjectStore(f.dir).threads.list(id).length, 2);
    for (const file of ["index.json", `${thread.id}.jsonl`]) assert.equal(statSync(join(dir, "threads", file)).mode & 0o777, 0o600);
    assert.equal(readFileSync(join(dir, "conversation.jsonl"), "utf8"), old);
    assert.equal(statSync(join(dir, "conversation.jsonl")).mtimeMs, before);
    const fresh = f.store.create("新项目");
    assert.deepEqual(f.store.threads.list(fresh.id).map(t => [t.id, t.title]), [["main", "主线"]]);
    assert.ok(existsSync(join(f.store.projectDir(fresh.id), "threads", "main.jsonl")));
  } finally { f.cleanup(); }
});

const tokens = { alice: "public-thread-test-alice-000001", bob: "public-thread-test-bob-00000002" };
const factory: SessionFactory = async options => {
  const session = await createStageSession({ ...options, root: packageRoot, model: { provider: "ollama", id: "qwen3.8:27b" } });
  const calls: Turn[] = options.stage === "script" ? [
    { call: "read_upstream", args: { stage: "story" } },
    ...sample("script").scenes.map(scene => ({ call: "write_scene", args: { scene } })),
    { call: "finalize_draft", args: {} },
  ] : [{ call: "write_draft", args: { artifact: sample("story") } }];
  session.agent.streamFunction = fakeStream(session.model!, [...calls, { text: "请审阅" }]).fn;
  return session;
};
async function setup(t: TestContext, hosted = false, makeSession = factory) {
  const f = fixture();
  const app = createLocalServer({ root: f.dir, sessionFactory: makeSession, ...(hosted ? { hosting: { mode: "hosted", tokens, dailyRuns: 20, maxConcurrent: 1 } } : { store: f.store }) });
  const base = await app.listen(0);
  t.after(async () => { await app.close(); f.cleanup(); });
  const request = (path: string, data?: unknown, method = data === undefined ? "GET" : "POST", user: keyof typeof tokens | null = "alice") => fetch(base + path, {
    method, headers: { "Content-Type": "application/json", ...(hosted && user ? { Authorization: `Bearer ${tokens[user]}` } : {}) },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  const project = hosted ? await (await request("/api/projects", { title: "会话项目" })).json() as ProjectDetail : f.project;
  const path = `/api/projects/${project.id}`;
  const timeline = async (thread = "main") => (await (await request(`${path}/threads/${thread}/timeline`)).json() as TimelineResponse).items;
  const ended = async () => {
    for (let i = 0; i < 1000; i++) {
      const p = await (await request(path)).json() as ProjectDetail;
      if (!p.running) return p;
      await setTimeout(10);
    }
    throw new Error("运行未结束");
  };
  return { ...f, app, base, path, project, request, timeline, ended };
}

test("REST 会话创建、改名、首句标题、默认消息路由与旧文件不变", async t => {
  const f = await setup(t), oldFile = join(f.store.projectDir(f.project.id), "conversation.jsonl");
  const old = JSON.stringify({ id: "old", at: "2026-01-01T00:00:00.000Z", kind: "user_message", text: "旧消息" }) + "\n";
  writeFileSync(oldFile, old, { mode: 0o600 });
  const oldStat = statSync(oldFile);
  const list = await (await f.request(`${f.path}/threads`)).json();
  assert.equal(list.default_thread_id, "main"); assert.equal(list.threads[0].title, "主线");
  const before = (await f.timeline())[0];
  assert.equal(before.kind, "user_message"); assert.equal(before.thread_id, "main");
  const response = await f.request(`${f.path}/threads`, {});
  assert.equal(response.status, 201);
  const thread = await response.json();
  const text = "🧵想拍一部关于雨中候车亭与旧钟表的温暖短片，再试个方向";
  assert.equal((await f.request(`${f.path}/messages`, { text, thread_id: thread.id })).status, 200);
  await f.ended();
  const rows = (await (await f.request(`${f.path}/threads`)).json()).threads;
  assert.equal(rows.find((r: { id: string }) => r.id === thread.id).title, Array.from(text).slice(0, 20).join(""));
  assert.equal((await f.request(`${f.path}/threads/${thread.id}`, { title: "  手动标题  " }, "PATCH")).status, 200);
  assert.equal((await f.request(`${f.path}/messages`, { text: "省略会话时改稿走主线" })).status, 200);
  await f.ended();
  assert.ok((await f.timeline()).some(i => i.kind === "user_message" && i.text === "省略会话时改稿走主线"));
  assert.ok(!(await f.timeline(thread.id)).some(i => i.kind === "user_message" && i.text.includes("省略会话")));
  assert.equal((await (await f.request(`${f.path}/timeline`)).json()).thread_id, "main");
  assert.deepEqual((await (await f.request(`${f.path}/timeline?thread_id=${thread.id}`)).json()).items, await f.timeline(thread.id));
  for (const title of ["", " ", "字".repeat(201), null, 5]) assert.ok((await f.request(`${f.path}/threads/${thread.id}`, { title }, "PATCH")).status >= 400);
  for (const thread_id of ["unknown", "../other", null, 5]) assert.ok((await f.request(`${f.path}/messages`, { text: "拒绝", thread_id })).status >= 400);
  const finalList = (await (await f.request(`${f.path}/threads`)).json()).threads;
  assert.equal(finalList.find((r: { id: string }) => r.id === thread.id).title, "手动标题");
  assert.equal(readFileSync(oldFile, "utf8"), old); assert.equal(statSync(oldFile).mtimeMs, oldStat.mtimeMs);
});

test("运行、改稿与采用自动推进属于发起会话，其他会话每次只追加一条提示；SSE 带会话", async t => {
  const f = await setup(t);
  const a = await (await f.request(`${f.path}/threads`, {})).json();
  const b = await (await f.request(`${f.path}/threads`, {})).json();
  const controller = new AbortController();
  const response = await fetch(f.base + f.path + "/events", { signal: controller.signal });
  const reader = response.body!.getReader();
  const frames: import("./server/protocol.js").ProjectEvent[] = [];
  const reading = (async () => {
    let pending = ""; const decoder = new TextDecoder();
    try {
      for (;;) {
        const { done, value } = await reader.read(); if (done) return;
        pending += decoder.decode(value, { stream: true });
        let end: number;
        while ((end = pending.indexOf("\n\n")) >= 0) {
          const frame = pending.slice(0, end); pending = pending.slice(end + 2);
          const data = frame.split("\n").find(line => line.startsWith("data: "));
          if (data) frames.push(JSON.parse(data.slice(6)));
        }
      }
    } catch (error) { if (!controller.signal.aborted) throw error; }
  })();
  try {
    const send = await f.request(`${f.path}/messages`, { text: "写一个温暖的故事", thread_id: a.id });
    assert.equal(send.status, 200); assert.equal((await send.json()).run.thread_id, a.id);
    await f.ended();
    const main = await f.timeline(), other = await f.timeline(b.id), own = await f.timeline(a.id);
    assert.deepEqual(main.map(i => i.kind), ["assistant_note"]);
    assert.deepEqual(other.map(i => i.kind), ["assistant_note"]);
    assert.ok(other.every(i => i.kind === "assistant_note" && i.notice_kind === "info"));
    assert.match((other[0] as { text: string }).text, /故事 v1.*另一会话交稿/);
    assert.ok(own.some(i => i.kind === "run" && i.status === "done" && i.version === 1));
    assert.ok(own.some(i => i.kind === "review_request"));
    assert.equal((await f.request(`${f.path}/messages`, { text: "再加强结尾", thread_id: a.id })).status, 200);
    await f.ended();
    assert.ok((await f.timeline(a.id)).some(i => i.kind === "run" && i.revise_from === 1 && i.version === 2));
    assert.equal((await f.timeline(b.id)).length, 2);
    assert.equal((await f.request(`${f.path}/stages/story/adopt`, { version: 2, thread_id: a.id })).status, 200);
    const detail = await f.ended();
    assert.equal(detail.stages.script.status, "pending_review"); assert.equal(detail.last_run?.thread_id, a.id);
    assert.equal((await f.timeline(b.id)).length, 3);
    assert.ok((await f.timeline(a.id)).some(i => i.kind === "run" && i.stage === "script"));
    for (let i = 0; i < 100 && !frames.some(e => e.type === "run_ended" && e.run.stage === "script"); i++) await setTimeout(10);
    const scoped = frames.filter(e => e.type !== "project_state");
    assert.ok(scoped.some(e => e.type === "message_update"));
    assert.ok(scoped.some(e => e.type === "run_ended" && e.run.stage === "script"));
    for (const event of scoped) {
      assert.equal(event.thread_id, event.type === "timeline_item" ? event.item.thread_id : a.id);
    }
  } finally { controller.abort(); await reading; }
});

test("项目锁跨会话；直接运行只用产物上下文，不读取任何时间线", async t => {
  let entered!: () => void, release!: () => void;
  const ready = new Promise<void>(r => { entered = r; }), gate = new Promise<void>(r => { release = r; });
  const f = await setup(t, false, async options => {
    entered(); await gate;
    const originalRead = options.store.threads.read, legacyRead = options.store.readConversation;
    options.store.threads.read = () => { throw new Error("模型上下文不得读取时间线"); };
    options.store.readConversation = () => { throw new Error("模型上下文不得读取旧时间线"); };
    try {
      const session = await factory(options);
      const prompt = session.prompt.bind(session);
      session.prompt = async (...args) => {
        assert.ok(!JSON.stringify(args).includes("HISTORY_SENTINEL"));
        try { return await prompt(...args); }
        finally { options.store.threads.read = originalRead; options.store.readConversation = legacyRead; }
      };
      return session;
    } catch (error) { options.store.threads.read = originalRead; options.store.readConversation = legacyRead; throw error; }
  });
  f.store.writeDraft(f.project.id, "story", sample("story")); f.store.adopt(f.project.id, "story", 1);
  const a = f.store.threads.create(f.project.id), b = f.store.threads.create(f.project.id);
  for (const thread of [a, b]) f.store.threads.append(f.project.id, thread.id, [{ id: thread.id, kind: "user_message", text: "HISTORY_SENTINEL", at: new Date().toISOString() }]);
  const starting = f.request(`${f.path}/stages/script/run`, { thread_id: a.id });
  try {
    await ready;
    assert.equal((await f.request(`${f.path}/messages`, { text: "不应写入", thread_id: b.id })).status, 409);
    assert.equal((await f.request(`${f.path}/stages/script/run`, { thread_id: b.id })).status, 409);
    assert.equal(f.store.threads.read(f.project.id, b.id)?.length, 1);
  } finally { release(); }
  assert.equal((await starting).status, 202);
  const detail = await f.ended(); assert.equal(detail.last_run?.stop_reason, "draft_written");
  assert.equal(detail.last_run?.thread_id, a.id);
  const sessions = f.store.readSessions(f.project.id).flat();
  assert.ok(!JSON.stringify(sessions).includes("HISTORY_SENTINEL"));
  assert.ok(JSON.stringify(sessions).includes(sample("story").logline));
});

for (const hosted of [false, true]) test(`会话更新时间与重启恢复归属（${hosted ? "hosted" : "local"}）`, async t => {
  const f = await setup(t, hosted);
  const store = hosted ? new ProjectStore(f.dir, "alice") : f.store;
  const thread = store.threads.create(f.project.id), initial = store.updatedAt(f.project.id);
  await setTimeout(15);
  store.threads.rename(f.project.id, thread.id, "保留名称");
  const updated = store.updatedAt(f.project.id); assert.ok(updated > initial);
  const info = { id: "orphan", thread_id: thread.id, stage: "story" as const, started_at: new Date().toISOString(), abort_requested: false };
  store.saveRunLock(f.project.id, info);
  store.threads.append(f.project.id, thread.id, [{ id: "orphan-item", at: info.started_at, kind: "run", run_id: info.id, stage: "story", status: "running" }]);
  // 两次重新创建服务，第二次不得重复追加恢复提示。
  for (let attempt = 0; attempt < 2; attempt++) {
    const recovery = createLocalServer({ root: f.dir, sessionFactory: factory, ...(hosted ? { hosting: { mode: "hosted", tokens } } : { store: new ProjectStore(f.dir) }) });
    const base = await recovery.listen(0);
    try {
      const headers = hosted ? { Authorization: `Bearer ${tokens.alice}` } : undefined;
      const response = await fetch(`${base}${f.path}/threads/${thread.id}/timeline`, { headers });
      const timeline = (await response.json() as TimelineResponse).items;
      assert.ok(timeline.some(i => i.kind === "run" && i.status === "interrupted" && i.thread_id === thread.id));
      assert.equal(timeline.filter(i => i.kind === "assistant_note").length, 1);
      assert.ok(timeline.some(i => i.kind === "assistant_note" && i.notice_kind === "interrupted"));
      assert.equal((await f.timeline()).length, 0);
      const detail = await (await fetch(`${base}${f.path}`, { headers })).json() as ProjectDetail;
      assert.equal(detail.last_run?.thread_id, thread.id);
      assert.ok(detail.updated_at >= updated);
      assert.equal(new ProjectStore(f.dir, hosted ? "alice" : undefined).threads.get(f.project.id, thread.id).title, "保留名称");
    } finally { await recovery.close(); }
  }
});

test("hosted 会话所有接口鉴权且跨租户404；路径与符号链接不可越过项目", async t => {
  const f = await setup(t, true);
  const own = new ProjectStore(f.dir, "alice"), bob = new ProjectStore(f.dir, "bob");
  const other = bob.create("另一租户项目");
  const thread = await (await f.request(`${f.path}/threads`, {})).json();
  for (const [suffix, data, method] of [
    ["/threads", undefined, "GET"], ["/threads", {}, "POST"],
    [`/threads/${thread.id}`, { title: "攻击" }, "PATCH"],
    [`/threads/${thread.id}/timeline`, undefined, "GET"],
    ["/timeline?thread_id=main", undefined, "GET"],
    ["/messages", { text: "攻击", thread_id: thread.id }, "POST"],
    ["/stages/story/run", { thread_id: thread.id }, "POST"],
  ] as const) {
    assert.equal((await f.request(f.path + suffix, data, method, null)).status, 401);
    const denied = await f.request(f.path + suffix, data, method, "bob");
    assert.equal(denied.status, 404); assert.equal((await denied.json()).error, "项目不存在");
  }
  assert.equal((await f.request(`${f.path}/threads/%2e%2e%2fother/timeline`)).status, 422);
  assert.equal((await f.request(`${f.path}/threads/${thread.id}`, { title: `  ${tokens.alice}  ` }, "PATCH")).status, 200);
  const publicRows = await (await f.request(`${f.path}/threads`)).text();
  assert.ok(!publicRows.includes(tokens.alice));
  renameSync(join(own.projectDir(f.project.id), "threads", `${thread.id}.jsonl`), join(own.projectDir(f.project.id), "threads", "saved.jsonl"));
  symlinkSync(join(bob.projectDir(other.id), "project.json"), join(own.projectDir(f.project.id), "threads", `${thread.id}.jsonl`));
  assert.throws(() => own.threads.read(f.project.id, thread.id), /越界/);
  const sibling = own.create("同租户另一个项目");
  symlinkSync(join(own.projectDir(sibling.id), "project.json"), join(own.projectDir(f.project.id), "threads", "index.json.tmp"));
  assert.throws(() => own.threads.rename(f.project.id, thread.id, "拒绝写入"), /越界/);
});

test("会话初始化失败也留在发起会话，其他会话只收到一次简短失败提示", async t => {
  const f = await setup(t, false, async () => { throw new Error("离线模拟初始化失败"); });
  const thread = f.store.threads.create(f.project.id);
  assert.equal((await f.request(`${f.path}/stages/story/run`, { thread_id: thread.id })).status, 422);
  const own = await f.timeline(thread.id), other = await f.timeline();
  assert.ok(own.some(i => i.kind === "run" && i.status === "failed"));
  assert.deepEqual(other.map(i => i.kind), ["assistant_note"]);
  assert.match((other[0] as { text: string }).text, /另一会话.*初始化失败/);
  assert.ok(other.every(i => i.kind === "assistant_note" && i.notice_kind === "error"));
  const detail = await f.ended(); assert.equal(detail.running, null); assert.equal(detail.last_run?.thread_id, thread.id);
});

test("只有产物而无旧会话的项目，跨会话改稿不会把审阅意见合成进主线", async t => {
  const f = await setup(t);
  f.store.writeDraft(f.project.id, "story", sample("story"));
  const mainBefore = await f.timeline();
  const thread = f.store.threads.create(f.project.id);
  assert.equal((await f.request(`${f.path}/messages`, { text: "只属于新会话的审阅意见", thread_id: thread.id })).status, 200);
  await f.ended();
  const mainAfter = await f.timeline();
  assert.deepEqual(mainAfter.slice(0, mainBefore.length), mainBefore);
  assert.deepEqual(mainAfter.slice(mainBefore.length).map(i => i.kind), ["assistant_note"]);
  assert.ok(!JSON.stringify(mainAfter).includes("只属于新会话的审阅意见"));
});
