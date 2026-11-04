import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createLocalServer } from "./server/index.js";
import { ProjectStore } from "./project/store.js";
import { fixture, packageRoot, sample } from "./testing/fixtures.js";
import { createStageSession } from "./agent/session.js";
import { fakeStream } from "./testing/fake-model.js";
import type { RunRecordsResponse, RunRecordResponse } from "./server/protocol.js";

const custom = (customType: string, data: unknown, timestamp = "2026-11-04T01:00:00Z") => ({ type: "custom", customType, data, timestamp });
function trace(store: ProjectStore, id: string, name: string, entries: unknown[]) {
  const dir = join(store.projectDir(id), "sessions");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${name}.jsonl`);
  writeFileSync(file, entries.map(entry => JSON.stringify(entry)).join("\n") + "\n");
  return file;
}
async function setup(t: TestContext, hosted = false) {
  const f = fixture();
  const tokens = { alice: "public-test-alice-token-000001", bob: "public-test-bob-token-0000002" };
  const app = createLocalServer({ root: f.dir, hosting: hosted ? { mode: "hosted", tokens } : { mode: "local" },
    sessionFactory: async options => {
      const session = await createStageSession({ ...options, root: packageRoot });
      session.agent.streamFunction = fakeStream(session.model!, [{ call: "write_draft", args: { artifact: sample("story") } }, { text: "完成" }]).fn;
      return session;
    },
  });
  const base = await app.listen(0);
  t.after(async () => { await app.close(); f.cleanup(); });
  const request = (path: string, user?: keyof typeof tokens, extra: RequestInit = {}) => fetch(base + path, {
    ...extra, headers: { ...(user ? { Authorization: `Bearer ${tokens[user]}` } : {}), ...extra.headers },
  });
  return { ...f, request, tokens, route: `/api/projects/${f.project.id}/run-records` };
}

test("运行记录按开始时间倒序，返回摘要、网页运行与会话 ID；旧/未结束记录不伪造摘要", async t => {
  const f = await setup(t);
  trace(f.store, f.project.id, "new", [
    { type: "session", id: "sdk-id", timestamp: "2026-11-04T02:00:00Z" },
    custom("web_run", { run_id: "web-id", stage: "script", thread_id: "thread-id" }),
    custom("stage_run_start", { stage: "script", model: "offline/model" }, "2026-11-04T03:00:00Z"),
    custom("stage_run_end", { duration_ms: 1234, turns: 3, stop_reason: "draft_written", errors: ["校验失败后修正"] }),
  ]);
  trace(f.store, f.project.id, "old", [custom("stage_run_start", { stage: "story" }), custom("stage_run_end", { duration_ms: 10, turns: 1, stop_reason: "no_draft", errors: [] })]);
  trace(f.store, f.project.id, "legacy", [{ type: "session", timestamp: "2026-11-03T01:00:00Z" }]);
  const list = await (await f.request(f.route)).json() as RunRecordsResponse;
  assert.deepEqual(list.records.map(r => r.id), ["new", "old", "legacy"]);
  assert.deepEqual(list.records[0], { id: "new", run_id: "web-id", thread_id: "thread-id", stage: "script", started_at: "2026-11-04T03:00:00.000Z", duration_ms: 1234, turns: 3, stop_reason: "draft_written", has_errors: true, scan_truncated: false });
  assert.equal(list.records[1].has_errors, false);
  assert.equal(list.records[2].stage, null);
  assert.equal(list.records[2].stop_reason, null);
  assert.equal(list.records[2].duration_ms, null);
  assert.equal(list.records[2].turns, null);
  assert.equal(list.truncated, false);
});

test("读取逐行事件，保留提示词/工具/usage；坏行与写入中的残行可见，接口不改文件", async t => {
  const f = await setup(t);
  const entries = [custom("stage_run_start", { system_prompt: "系统提示", prompt: "完整用户提示", tools: ["write_draft"] }),
    { type: "message", message: { role: "assistant", content: [{ type: "toolCall", name: "write_draft", arguments: { artifact: {} } }], usage: { totalTokens: 12 } } }];
  const file = trace(f.store, f.project.id, "readable", entries);
  appendFileSync(file, '\ninvalid-json\n{"partial":');
  const before = readFileSync(file);
  const result = await (await f.request(`${f.route}/readable`)).json() as RunRecordResponse;
  assert.deepEqual(result.events.slice(0, 2).map(row => row.event), entries);
  assert.deepEqual(result.events.slice(2).map(row => [row.line, row.error]), [[4, "invalid_json"], [5, "invalid_json"]]);
  assert.equal(result.truncated, false);
  assert.deepEqual(readFileSync(file), before);
  assert.deepEqual(readdirSync(join(f.store.projectDir(f.project.id), "sessions")), ["readable.jsonl"]);
  const empty = f.store.create("尚未运行");
  assert.deepEqual((await (await f.request(`/api/projects/${empty.id}/run-records`)).json()).records, []);
  assert.equal(existsSync(join(f.store.projectDir(empty.id), "sessions")), false);
  assert.equal((await f.request(`${f.route}/absent`)).status, 404);
  assert.equal((await f.request(`${f.route}/readable`, undefined, { method: "POST" })).status, 404);
});

test("字段截断标注原长度；大行跳过；总响应和扫描均有硬上限", async t => {
  const f = await setup(t);
  const long = "文".repeat(20_000);
  const file = trace(f.store, f.project.id, "large", [{ type: "message", text: long }]);
  let response = await f.request(`${f.route}/large`);
  let result = await response.json() as RunRecordResponse;
  assert.equal((result.events[0].event as { text: string }).text.length, 16_384);
  assert.deepEqual(result.events[0].truncations, [{ path: "/text", original_length: 20_000, unit: "utf16" }]);
  assert.equal(result.truncated, true);
  writeFileSync(file, JSON.stringify({ huge: "x".repeat(1_048_576) }) + "\n" + JSON.stringify({ type: "after" }) + "\n");
  result = await (await f.request(`${f.route}/large`)).json();
  assert.equal(result.events[0].error, "line_too_large");
  assert.ok(result.events[0].original_bytes! > 1_048_576);
  assert.deepEqual(result.events[1].event, { type: "after" });
  writeFileSync(file, (JSON.stringify({ text: "文".repeat(10_000) }) + "\n").repeat(700));
  response = await f.request(`${f.route}/large`);
  const wire = await response.text();
  result = JSON.parse(wire);
  assert.ok(Buffer.byteLength(wire) <= 1_048_576);
  assert.equal(result.truncated, true);
  assert.ok(result.events.length < 700);
  const list = await (await f.request(f.route)).json() as RunRecordsResponse;
  assert.equal(list.records[0].scan_truncated, true);
});

test("非法 ID、路径穿越与跨项目符号链接被拒绝", async t => {
  const f = await setup(t);
  for (const id of ["%2e%2e%2fsecret", "%2Fetc%2Fpasswd", "a%5Cb", "%00", "bad.jsonl", "x".repeat(81), "%ZZ"]) {
    assert.ok((await f.request(`${f.route}/${id}`)).status >= 400, id);
  }
  assert.equal((await f.request(`/api/projects/%2e%2e%2fsecret/run-records`)).status, 422);
  const other = f.store.create("另一个项目");
  const target = trace(f.store, other.id, "private", [{ private: "其他项目" }]);
  trace(f.store, f.project.id, "own", []);
  symlinkSync(target, join(f.store.projectDir(f.project.id), "sessions", "linked.jsonl"));
  assert.equal((await f.request(`${f.route}/linked`)).status, 422);
  const third = f.store.create("目录链接");
  symlinkSync(join(f.store.projectDir(other.id), "sessions"), join(f.store.projectDir(third.id), "sessions"));
  assert.equal((await f.request(`/api/projects/${third.id}/run-records`)).status, 422);
});

test("结构字段、嵌套 JSON、文本认证信息及 URL 凭据先脱敏再截断，普通提示词不变", async t => {
  const f = await setup(t);
  const secret = "synthetic-secret-for-test";
  trace(f.store, f.project.id, "secrets", [{ type: "custom", data: {
    apiKey: secret, DEEPSEEK_API_KEY: secret, access_token: secret, password: secret,
    headers: { "x-custom-auth": secret }, env: { CUSTOM_VALUE: secret }, credentials: { value: secret },
    nested: JSON.stringify({ authorization: secret, fine: "可读提示词" }),
    AWS_SECRET_ACCESS_KEY: secret, accessToken: secret, AWS_ACCESS_KEY_ID: secret,
    text: `Authorization: Bearer ${secret}\napi_key="${secret}"\nCookie: session=${secret}; other=${secret}\nhttps://user:${secret}@example.com/?token=${secret}\nAWS_SECRET_ACCESS_KEY=${secret}`,
    prompt: "正常的系统与用户提示词、工具参数应当保留", huge: "Bearer " + secret.repeat(900),
  } }]);
  const response = await f.request(`${f.route}/secrets`);
  const wire = await response.text();
  assert.ok(!wire.includes(secret), wire);
  const data = JSON.parse(wire).events[0].event.data;
  assert.equal(data.apiKey, "[REDACTED]");
  assert.equal(data.headers, "[REDACTED]");
  assert.equal(data.env, "[REDACTED]");
  assert.equal(data.prompt, "正常的系统与用户提示词、工具参数应当保留");
  assert.equal(JSON.parse(data.nested).fine, "可读提示词");
});

test("容器、嵌套深度与事件数限额显式标注，非法事件不回传原文", async t => {
  const f = await setup(t);
  let deep: unknown = "底部";
  for (let i = 0; i < 25; i++) deep = { nested: deep };
  const file = trace(f.store, f.project.id, "bounded", [
    { values: Array.from({ length: 150 }, (_, i) => i), deep },
    ...Array.from({ length: 2100 }, () => ({ type: "short" })),
  ]);
  let result = await (await f.request(`${f.route}/bounded`)).json() as RunRecordResponse;
  assert.equal(result.events.length, 2000);
  assert.equal(result.truncated, true);
  assert.ok(result.events[0].truncations?.some(t => t.path === "/values" && t.original_length === 150 && t.unit === "items"));
  assert.ok(result.events[0].truncations?.some(t => t.unit === "depth"));
  writeFileSync(file, 'null\n[]\n"private raw text"\n');
  result = await (await f.request(`${f.route}/bounded`)).json();
  assert.deepEqual(result.events.map(row => row.error), ["invalid_event", "invalid_event", "invalid_event"]);
  assert.ok(!JSON.stringify(result).includes("private raw text"));
});

test("普通长 ASCII 提示词可读取并截断，不被识别为凭据", async t => {
  const f = await setup(t);
  const prompt = "ordinary.text-".repeat(20_000);
  trace(f.store, f.project.id, "ascii", [{ prompt }]);
  const result = await (await f.request(`${f.route}/ascii`)).json() as RunRecordResponse;
  assert.equal(result.events[0].event?.prompt, prompt.slice(0, 16_384));
  assert.deepEqual(result.events[0].truncations, [{ path: "/prompt", original_length: prompt.length, unit: "utf16" }]);
});

test("hosted 列表与详情沿用鉴权、租户隔离及令牌/路径脱敏", async t => {
  const f = await setup(t, true);
  const alice = new ProjectStore(f.dir, "alice"), bob = new ProjectStore(f.dir, "bob");
  const a = alice.create("A"), b = bob.create("B");
  trace(alice, a.id, "record", [{ text: `${f.dir}/private ${f.tokens.bob}` }]);
  trace(bob, b.id, "record", [{ text: "Bob 内容" }]);
  const route = `/api/projects/${a.id}/run-records`;
  for (const suffix of ["", "/record"]) {
    assert.equal((await f.request(route + suffix)).status, 401);
    assert.equal((await f.request(route + suffix, "bob")).status, 404);
    assert.equal((await f.request(`/api/projects/${b.id}/run-records${suffix}`, "alice")).status, 404);
    const response = await f.request(route + suffix, "alice");
    assert.equal(response.status, 200);
    const text = await response.text();
    assert.ok(!text.includes(f.tokens.bob) && !text.includes(f.dir) && !text.includes("Bob 内容"));
  }
});

test("真实 SDK 离线运行生成的文件可列出与读取，thread_id 与启动响应一致", async t => {
  const f = await setup(t);
  const thread = f.store.threads.create(f.project.id, "运行会话");
  const started = await (await f.request(`/api/projects/${f.project.id}/stages/story/run`, undefined, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ thread_id: thread.id }),
  })).json();
  for (let i = 0; i < 200; i++) {
    const detail = await (await f.request(`/api/projects/${f.project.id}`)).json();
    if (!detail.running) break;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  const result = await (await f.request(f.route)).json() as RunRecordsResponse;
  assert.equal(result.records.length, 1);
  assert.equal(result.records[0].run_id, started.id);
  assert.equal(result.records[0].thread_id, thread.id);
  assert.equal(result.records[0].stop_reason, "draft_written");
  const detail = await (await f.request(`${f.route}/${result.records[0].id}`)).json() as RunRecordResponse;
  assert.ok(detail.events.some(row => row.event?.customType === "stage_run_start"));
  assert.ok(detail.events.some(row => row.event?.customType === "stage_run_end"));
});
