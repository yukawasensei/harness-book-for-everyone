import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { setTimeout } from "node:timers/promises";
import { createLocalServer } from "./server/index.js";
import type { WorkspaceEvent, WorkspaceTimelineResponse } from "./server/protocol.js";
import { WorkspaceProjects } from "./agent-v2/project.js";
import { WorkspaceSkills } from "./agent-v2/skills.js";
import { RunRecords } from "./project/run-records.js";
import { workspaceDemo } from "./server/demo.js";
import { WorkspaceRuns } from "./server/runs.js";
import { fixture } from "./testing/fixtures.js";
import type { Turn } from "./testing/fake-model.js";

type Tester = Awaited<ReturnType<typeof api>>;
const httpFetch = globalThis.fetch.bind(globalThis);

async function api(t: TestContext, demo = true, skipDemoDelay = true) {
  const root = mkdtempSync(join(import.meta.dirname, ".workspace-test-"));
  if (!demo) {
    mkdirSync(join(root, "pi-agent"));
    copyFileSync(new URL("../pi-agent/models.json", import.meta.url), join(root, "pi-agent/models.json"));
  }
  const app = createLocalServer({ root, demo, script: demo && skipDemoDelay ? workspaceDemo : undefined, hosting: { mode: "local" } });
  t.after(async () => {
    await app.close();
    rmSync(root, { recursive: true, force: true });
  });
  const origin = await app.listen(0);
  async function request(path: string, method = "GET", payload?: unknown) {
    const response = await httpFetch(origin + path, { method,
      ...(payload === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }),
    });
    return { status: response.status, data: response.status === 204 ? null : await response.json() };
  }
  const created = await request("/api/projects", "POST", { title: "试拍" });
  assert.equal(created.status, 201);
  assert.equal(created.data.attention, null);
  return { request, project: `/api/projects/${created.data.id}`, root, id: created.data.id, origin };
}

test("文件保存回填校验，拒绝用已过期的版本覆盖新稿", async t => {
  const { request, project } = await api(t);
  const saved = await request(project + "/file", "PUT", { path: "story.md", base_hash: null, content: "不完整" });
  assert.equal(saved.status, 200);
  assert.equal(saved.data.check.status, "error");
  assert.equal(saved.data.check.issues[0].path, "story.md");
  assert.ok(saved.data.check.issues[0].hint);
  const stale = await request(project + "/file", "PUT", { path: "story.md", base_hash: null, content: "覆盖" });
  assert.deepEqual(stale.data.details, { path: "story.md", current_hash: saved.data.hash });
  assert.equal(stale.status, 409);
  const read = await request(project + "/file?path=story.md");
  assert.equal(read.data.content, "不完整");
});

async function finished({ request, project }: Tester, run: string) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const { data } = await request(project + "/timeline");
    const events = (data as WorkspaceTimelineResponse).events.filter(event => event.run_id === run);
    if (events.some(event => event.type === "run_finished")) return events;
    await setTimeout(25);
  }
  throw new Error("运行未结束");
}

function eventOf<T extends WorkspaceEvent["type"]>(events: WorkspaceEvent[], type: T) {
  const event = events.find(event => event.type === type);
  assert.ok(event, `${type}: ${JSON.stringify(events.slice(-4))}`);
  return event as Extract<WorkspaceEvent, { type: T }>;
}

test("deliver 校验并去除 next_step 首尾空白，也接受省略字段", async t => {
  const storage = fixture();
  t.after(storage.cleanup);
  const project = new WorkspaceProjects(storage.dir, String).create("交稿参数");
  const nextStep = "改".repeat(40);
  const args = { files: ["brief.md"], summary: "简报已完成" };
  const runs = new WorkspaceRuns({ root: storage.dir, skills: new WorkspaceSkills(), modelLabel: "离线",
    script: (_, message) => message.text === "验证建议" ? [
      { call: "deliver", args: { ...args, next_step: " \n " } },
      { call: "deliver", args: { ...args, next_step: nextStep + "改" } },
      { call: "deliver", args: { ...args, next_step: `  ${nextStep}\n` } },
    ] : [{ call: "deliver", args }] });
  t.after(() => runs.close());

  const first = runs.send(project, { request_id: "with-suggestion", text: "验证建议" });
  assert.equal((await runs.wait(project))?.reason, "awaiting_review");
  const events = project.history.events.filter(event => event.run_id === first.run_id);
  const statuses = events.flatMap(event => event.type === "tool" && event.data.tool === "deliver" ? [event.data.status] : []);
  assert.deepEqual(statuses, ["running", "failed", "running", "failed", "running", "succeeded"]);
  assert.equal(eventOf(events, "delivery").data.next_step, nextStep);

  const legacy = runs.send(project, { request_id: "without-suggestion", text: "交付终稿" });
  assert.equal((await runs.wait(project))?.reason, "awaiting_review");
  assert.equal(eventOf(project.history.events.filter(event => event.run_id === legacy.run_id), "delivery").data.next_step, undefined);
});

test("交稿补列本轮改动，采用快照收录更新内容和删除结果", async t => {
  const storage = fixture();
  t.after(storage.cleanup);
  const project = new WorkspaceProjects(storage.dir, String).create("交稿清单");
  const scene = "script/S01.md", listedScene = "script/S02.md", from = "notes/source.md", to = "notes/target.md";
  project.save(scene, "原剧本");
  project.save(listedScene, "另一场原剧本");
  const moved = project.save(from, "场记");
  project.save("notes/obsolete.md", "过期场记");
  const rewritten = project.save("notes/cue.md", "原场记");
  const runs = new WorkspaceRuns({ root: storage.dir, skills: new WorkspaceSkills(), modelLabel: "离线",
    script: (_, message): Turn[] => message.text === "采用初稿" ? [
      { call: "deliver", args: { files: [scene, listedScene, from, "notes/obsolete.md"], summary: "初稿" } },
    ] : [
      { call: "edit_file", args: { path: scene, old_text: "原剧本", new_text: "修订剧本" } },
      { call: "write_file", args: { path: listedScene, content: "另一场修订剧本" } },
      { call: "delete_file", args: { path: "notes/obsolete.md" } },
      { call: "write_file", args: { path: rewritten.path, content: rewritten.content } },
      { call: "write_file", args: { path: "bible/C01.md", content: "设定" } },
      { call: "deliver", args: { files: ["bible/C01.md", listedScene, "notes/obsolete.md"], summary: "设定集已整理" } },
    ] });
  t.after(() => runs.close());

  const first = runs.send(project, { request_id: "draft", text: "采用初稿" });
  assert.equal((await runs.wait(project))?.reason, "awaiting_review");
  project.adopt(eventOf(project.history.events.filter(e => e.run_id === first.run_id), "delivery").data.id);
  project.save("notes/prior.md", "本轮开始前的改动");

  const revision = runs.send(project, { request_id: "bible", text: "整理设定集" });
  project.move(from, to, moved.hash);
  assert.equal((await runs.wait(project))?.reason, "awaiting_review");
  const { data } = eventOf(project.history.events.filter(e => e.run_id === revision.run_id), "delivery");
  assert.deepEqual(data.files, [
    { path: "bible/C01.md", hash: project.file("bible/C01.md").hash },
    { path: listedScene, hash: project.file(listedScene).hash, changed_since_adoption: true },
    { path: "notes/obsolete.md", hash: null, changed_since_adoption: true },
    { path: from, hash: null, auto_listed: true, changed_since_adoption: true },
    { path: to, hash: moved.hash, auto_listed: true },
    { path: scene, hash: project.file(scene).hash, auto_listed: true, changed_since_adoption: true },
    { path: rewritten.path, hash: rewritten.hash, auto_listed: true },
  ]);
  const { snapshot } = project.adopt(data.id);
  assert.deepEqual(snapshot.files.find(file => file.path === scene), { path: scene, hash: project.file(scene).hash });
  assert.ok(!snapshot.files.some(file => file.path === from || file.path === "notes/obsolete.md"));
});

test("文件 API 拒绝链接和只读目录，对重命名和删除核对基准哈希", async t => {
  const { request, project, root, id } = await api(t);
  symlinkSync(join(root, "projects"), join(root, "projects", id, "alias"));
  for (const path of ["../project.json", "alias", ".reelloom/project.json"]) {
    assert.equal((await request(project + "/file?path=" + encodeURIComponent(path))).data.code, "path_denied");
  }
  assert.equal((await request(project + "/file", "PUT", {
    path: "board/compiled/storyboard.md", base_hash: null, content: "手改",
  })).status, 403);
  const { data: file } = await request(project + "/file", "PUT", { path: "notes/a.md", content: "甲", base_hash: null });
  const { data: moved, status } = await request(project + "/file/move", "POST", { from: file.path, to: "more/b.md", base_hash: file.hash });
  assert.equal(status, 200);
  assert.equal(moved.file.content, "甲");
  assert.equal((await request(project + "/file?path=notes/a.md")).status, 404);
  assert.equal((await request(project + "/file", "DELETE", { path: moved.file.path, base_hash: "0".repeat(64) })).status, 409);
  assert.equal((await request(project + "/file", "DELETE", { path: moved.file.path, base_hash: moved.file.hash })).status, 200);
});

test("默认演示留出可停止的运行时间，停止后仍可继续请求", async t => {
  const client = await api(t, true, false);
  const { request, project } = client;
  const { data: idea } = await request(project + "/messages", "POST", { request_id: "idea", text: "拍一部末班车短片" });
  const opening = await finished(client, idea.run_id);
  assert.ok(eventOf(opening, "run_finished").data.duration_ms >= 400);
  const { data: question } = eventOf(opening, "question");
  const { data: answer } = await request(project + `/questions/${question.id}/answer`, "POST", { request_id: "answer", option_id: question.options[0].id });
  assert.deepEqual((await request(project)).data.active_run?.id, answer.run_id);
  const busy = await request(project + "/messages", "POST", { request_id: "busy", text: "再等一下" });
  assert.equal(busy.status, 409);
  const stop = await request(project + "/abort", "POST", { run_id: answer.run_id });
  assert.equal(stop.status, 202);
  assert.equal(eventOf(await finished(client, answer.run_id), "run_finished").data.stop_reason, "aborted");
  assert.equal((await request(project)).data.active_run, null);
});

test("离线演示提问、生成分镜、改名、强制采用与恢复走同一 HTTP/SSE 契约", async t => {
  const client = await api(t);
  const { request, project, origin } = client;
  const { data: idea } = await request(project + "/messages", "POST", { request_id: "idea", text: "拍一部末班车短片", refs: ["brief.md"] });
  const opening = await finished(client, idea.run_id);
  assert.equal(eventOf(opening, "run_finished").data.stop_reason, "waiting_for_user",
    JSON.stringify(opening.find(event => event.type === "error")?.data));
  assert.equal((await request("/api/projects")).data[0].attention, "question");
  const question = eventOf(opening, "question");
  const { data: answer } = await request(project + `/questions/${question.data.id}/answer`, "POST", { request_id: "answer", option_id: question.data.options[0].id });
  const generation = await finished(client, answer.run_id);
  assert.equal(eventOf(generation, "run_finished").data.stop_reason, "awaiting_review");
  assert.equal((await request("/api/projects")).data[0].attention, "delivery");
  assert.ok(generation.some(event => event.type === "validation" && event.data.scope === "all" && event.data.check.status === "ok"));
  const initial = eventOf(generation, "delivery");
  assert.equal(initial.data.next_step, "把主角改名为叶澄");
  assert.deepEqual(initial.data.storyboard, { shot_count: 2, duration_s: 60 });
  async function replayAfter(seq: number) {
    const stream = await fetch(origin + project + "/events?after=0", { headers: { "Last-Event-ID": String(seq) } });
    const reader = stream.body!.getReader();
    try {
      const frame = new TextDecoder().decode((await reader.read()).value);
      return JSON.parse(frame.split("\n")[1].slice("data: ".length)) as WorkspaceEvent;
    } finally { await reader.cancel(); }
  }
  assert.deepEqual(await replayAfter(initial.seq - 1), initial);
  const initialAdoptPath = project + `/deliveries/${initial.data.id}/adopt`;
  const { data: draft } = await request(project + "/file?path=story.md");
  const { data: changedDraft } = await request(project + "/file", "PUT",
    { path: draft.path, base_hash: draft.hash, content: draft.content + "\n" });
  const beforeConflict = (await request(project + "/timeline")).data as WorkspaceTimelineResponse;
  const firstConflict = await request(initialAdoptPath, "POST", {});
  assert.equal(firstConflict.status, 409);
  assert.equal(firstConflict.data.code, "version_conflict");
  assert.deepEqual((await request(project + "/timeline")).data, beforeConflict);
  assert.equal((await request(project + "/file", "PUT",
    { path: draft.path, base_hash: changedDraft.hash, content: draft.content })).status, 200);

  const beforeAdopt = (await request(project + "/timeline")).data as WorkspaceTimelineResponse;
  const { status: adoptedStatus, data: original } = await request(initialAdoptPath, "POST", {});
  assert.equal(adoptedStatus, 201);
  assert.equal((await request(initialAdoptPath, "POST", {})).status, 200);
  const afterAdopt = (await request(project + "/timeline")).data as WorkspaceTimelineResponse;
  const adoptedChanges = afterAdopt.events.slice(beforeAdopt.events.length);
  const adopted = eventOf(adoptedChanges, "delivery_decided");
  assert.deepEqual(adoptedChanges, [adopted]);
  assert.deepEqual(adopted.data, {
    id: initial.data.id, decision: "adopted", snapshot_id: original.id, next_step: "把主角改名为叶澄",
  });
  assert.deepEqual(await replayAfter(adopted.seq - 1), adopted);
  assert.equal((await request("/api/projects")).data[0].attention, null);
  const { data: continuation } = await request(project + "/messages", "POST", { request_id: "continue", text: initial.data.next_step });
  const continued = await finished(client, continuation.run_id);
  const followUp = eventOf(continued, "delivery");
  assert.match(followUp.data.summary, /主角现名叶澄/);
  assert.equal(followUp.data.next_step, undefined);
  const { data: continuedTrace } = await request(project + `/run-records/${continuation.run_id}`);
  assert.equal(continuedTrace.events[0].event.prompt,
    "（用户已采用上一次交稿，建议的下一步是：把主角改名为叶澄）\n\n把主角改名为叶澄");
  const { data: rename } = await request(project + "/messages", "POST", { request_id: "rename", text: "把主角改名为林舟，所有文件同步" });
  const edited = await finished(client, rename.run_id);
  const { data: renameTrace } = await request(project + `/run-records/${rename.run_id}`);
  assert.equal(renameTrace.events[0].event.prompt, "把主角改名为林舟，所有文件同步");
  const latest = eventOf(edited, "delivery");
  assert.match(latest.data.summary, /主角现名林舟/);
  assert.equal(edited.filter(event => event.type === "tool" && event.data.status === "succeeded").length, 8);
  const compiledPath = "board/compiled/storyboard.md";
  const changed = edited.flatMap(event => event.type === "file_changed" ? [event.data.path] : []);
  assert.deepEqual(changed.sort(), ["bible/C01.md", "board/S01.md", compiledPath, "brief.md", "script/S01.md", "story.md"].sort());
  for (const path of changed) {
    const query = new URLSearchParams({ path, base: `run:${rename.run_id}:before`, target: `run:${rename.run_id}:after` });
    const roundDiff = await request(`${project}/diff?${query}`);
    assert.equal(roundDiff.status, 200, path);
    assert.match(roundDiff.data.patch, /^\+[^+].*林舟/m, path);
  }
  const { data: renamed } = await request(project + "/file?path=story.md");
  assert.match(renamed.content, /林舟/);
  assert.doesNotMatch(renamed.content, /林宁/);
  const { data: saved } = await request(project + "/file", "PUT", { path: "story.md", base_hash: renamed.hash, content: renamed.content + "\n" });
  const board = await request(project + "/file?path=board%2Fcompiled%2Fstoryboard.md");
  assert.equal(board.data.stale, true);
  const exportResult = await fetch(origin + project + "/board/export");
  assert.equal(exportResult.headers.get("x-reelloom-stale"), "true");
  assert.match(await exportResult.text(), /林舟/);
  const conflict = await request(project + `/deliveries/${latest.data.id}/adopt`, "POST", {});
  assert.equal(conflict.status, 409);
  assert.deepEqual(conflict.data.details.changed, [{ path: "story.md", current_hash: saved.hash }]);
  const forced = await request(project + `/deliveries/${latest.data.id}/adopt`, "POST", { force: true });
  assert.equal(forced.status, 201);
  assert.deepEqual(forced.data.changed_since_delivery, conflict.data.details.changed);
  const diff = await request(project + `/diff?path=story.md&base=snapshot:${original.id}&target=run:${rename.run_id}:after`);
  assert.match(diff.data.patch, /-.*林宁/);
  assert.match(diff.data.patch, /\+.*林舟/);
  const restored = await request(project + `/snapshots/${original.id}/restore`, "POST", { path: "story.md", base_hash: saved.hash });
  assert.equal(restored.status, 200);
  assert.match(restored.data.content, /林宁/);
  const timeline = (await request(project + "/timeline")).data as WorkspaceTimelineResponse;
  assert.deepEqual(eventOf(timeline.events.filter(event => event.run_id === rename.run_id), "delivery_decided").data, {
    id: latest.data.id, decision: "adopted", snapshot_id: forced.data.id,
  });
  const continuedMessageId = eventOf(continued, "run_started").data.message_id;
  const userMessage = timeline.events.find(event => event.type === "message" && event.data.id === continuedMessageId);
  assert.ok(userMessage?.type === "message" && userMessage.data.role === "user");
  assert.equal(userMessage.data.text, initial.data.next_step);
  assert.ok(userMessage.seq > eventOf(timeline.events, "delivery_decided").seq);
  const last = timeline.events.at(-1)!;
  const stream = await fetch(origin + project + "/events?after=0", { headers: { "Last-Event-ID": String(last.seq - 1) } });
  const reader = stream.body!.getReader();
  const replay = new TextDecoder().decode((await reader.read()).value);
  await reader.cancel();
  assert.ok(replay.startsWith(`id: ${last.seq}\n`));

  const compiledURL = `${project}/file?path=${encodeURIComponent(compiledPath)}`;
  assert.equal((await request(project + "/board/assemble", "POST", {})).data.file?.stale, false);
  assert.equal((await request(compiledURL)).data.stale, false);
  const bible = (await request(project + "/file?path=bible%2FC01.md")).data;
  const changedBible = await request(project + "/file", "PUT", { path: bible.path, base_hash: bible.hash, content: bible.content + "\n" });
  assert.equal(changedBible.status, 200);
  assert.notEqual(changedBible.data.hash, bible.hash);
  const fromTree = async () => (await request(project + "/files")).data.entries.find((entry: { path: string }) => entry.path === compiledPath);
  assert.equal((await request(compiledURL)).data.stale, true);
  assert.equal((await fromTree()).stale, true);
  const assembled = await request(project + "/board/assemble", "POST", {});
  assert.equal(assembled.data.check.status, "ok");
  const current = (await request(compiledURL)).data;
  assert.equal(current.stale, false);
  assert.equal((await fromTree()).stale, false);
  assert.equal(current.read_only, true);
  const denied = await request(project + "/file", "PUT", { path: compiledPath, base_hash: current.hash, content: "手改" });
  assert.equal(denied.status, 403);
  assert.equal(denied.data.code, "path_denied");
  assert.equal((await request(compiledURL)).data.hash, current.hash);
});

test("运行中可改项目标题，软删除须待运行结束并保留整个项目", async t => {
  const priorModel = process.env.MODEL_ID;
  process.env.MODEL_ID = "ollama/qwen3.8:27b";
  t.after(() => {
    if (priorModel === undefined) delete process.env.MODEL_ID;
    else process.env.MODEL_ID = priorModel;
  });
  let markStarted!: () => void, release!: () => void;
  const started = new Promise<void>(resolve => { markStarted = resolve; });
  const gate = new Promise<void>(resolve => { release = resolve; });
  t.mock.method(globalThis, "fetch", async () => {
    markStarted();
    await gate;
    const chunks = [
      { id: "test", choices: [{ index: 0, delta: { role: "assistant", content: "完成" }, finish_reason: null }] },
      { id: "test", choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
    ];
    return new Response(chunks.map(chunk => `data: ${JSON.stringify(chunk)}\n\n`).join("") + "data: [DONE]\n\n",
      { headers: { "Content-Type": "text/event-stream" } });
  });
  const client = await api(t, false);
  const { project, request, root, id } = client;
  const { data: startedRun } = await request(project + "/messages", "POST", { request_id: "run", text: "先只回复" });
  try {
    await Promise.race([started, setTimeout(1500, undefined, { ref: false }).then(() => { throw new Error("模型桩未收到请求"); })]);
    const rename = await request(project, "PATCH", { title: "新标题" });
    assert.equal(rename.status, 200);
    assert.equal(rename.data.title, "新标题");
    assert.equal(rename.data.active_run.id, startedRun.run_id);
    const busy = await request(project, "DELETE", {});
    assert.equal(busy.status, 409);
    assert.equal(busy.data.code, "run_busy");
  } finally { release(); }
  await finished(client, startedRun.run_id);

  const available = await request("/api/projects");
  assert.equal(available.data[0].title, "新标题");
  const trash = join(root, "projects", ".trash");
  symlinkSync(root, trash);
  assert.equal((await request(project, "DELETE", {})).status, 403);
  assert.equal((await request(project)).status, 200);
  rmSync(trash);
  assert.equal((await request(project, "DELETE", {})).status, 204);
  assert.deepEqual((await request("/api/projects")).data, []);
  assert.equal((await request(project)).status, 404);
  assert.equal((await request(project + "/file?path=brief.md")).status, 404);
  const entries = readdirSync(trash);
  assert.equal(entries.length, 1);
  assert.ok(entries[0].startsWith(id + "-"));
  assert.equal(JSON.parse(readFileSync(join(trash, entries[0], ".reelloom/project.json"), "utf8")).title, "新标题");
  assert.ok(readFileSync(join(trash, entries[0], ".reelloom/audit.jsonl"), "utf8").includes(startedRun.run_id));
  assert.match(readFileSync(join(trash, entries[0], "brief.md"), "utf8"), /sources: \{\}/);
});

test("重启继续同一个 pi 会话，引用进提示只带路径", async t => {
  const storage = fixture();
  t.after(storage.cleanup);
  const options = { root: storage.dir, skills: new WorkspaceSkills(), modelLabel: "离线",
    script: () => [{ text: "收到。" }] };
  const first = new WorkspaceProjects(storage.dir, String).create("持久项目");
  first.save("notes.md", "只有读取工具才能看到这份文件。");
  const one = new WorkspaceRuns(options);
  let initialContext: number;
  try {
    const accepted = one.send(first, { request_id: "one", text: "第一轮" });
    assert.equal((await one.wait(first))?.reason, "stop");
    const entry = new RunRecords(first).read(accepted.run_id).events[0].event!;
    initialContext = (entry.context_notes as { messages_before: number }).messages_before;
  } finally { await one.close(); }
  const second = new WorkspaceProjects(storage.dir, String).get(first.meta.id);
  const two = new WorkspaceRuns(options);
  try {
    const accepted = two.send(second, { request_id: "two", text: "继续聊", refs: ["notes.md"] });
    assert.equal((await two.wait(second))?.reason, "stop");
    const begin = new RunRecords(second).read(accepted.run_id).events[0].event!;
    assert.match(String(begin.prompt), /notes\.md/);
    assert.doesNotMatch(String(begin.prompt), /只有读取工具/);
    assert.ok((begin.context_notes as { messages_before: number }).messages_before >= initialContext + 2);
    assert.ok(second.history.cursor > first.history.cursor);
  } finally { await two.close(); }
});

test("同一项目运行中拒绝新轮，重复请求返回原运行并可停止", async t => {
  const storage = fixture();
  t.after(storage.cleanup);
  const project = new WorkspaceProjects(storage.dir, String).create("停止项目");
  const runs = new WorkspaceRuns({ root: storage.dir, skills: new WorkspaceSkills(), modelLabel: "离线",
    script: () => [{ text: "已运行。" }] });
  try {
    const request = { request_id: "one", text: "开始" };
    const running = runs.send(project, request);
    assert.deepEqual(runs.send(project, request), running);
    assert.throws(() => runs.send(project, { request_id: "two", text: "另一条" }), /正在运行/);
    assert.equal(runs.abort(project, running.run_id).status, "stopping");
    assert.equal((await runs.wait(project))?.reason, "aborted");
    assert.equal(project.activeRun, null);
  } finally { await runs.close(); }
});
