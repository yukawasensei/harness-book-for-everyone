import assert from "node:assert/strict";
import { test } from "node:test";
import { createLocalServer } from "./server/index.js";
import { createDemoSession } from "./server/demo.js";
import { fixture, packageRoot, sample } from "./testing/fixtures.js";
import { RunRecords } from "./project/run-records.js";

async function idle(url: string) {
  for (let i = 0; i < 200; i++) {
    const state = await (await fetch(url)).json();
    if (!state.running) return state;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error("诊断演示超时");
}
const post = (url: string, input: unknown) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });

test("诊断 API 演示：人触发、锁/SSE、错引修正、历史、按问题返工 v2 及来源、discarded 拒绝", async () => {
  const f = fixture();
  const id = f.project.id;
  f.store.writeDraft(id, "story", sample("story")); f.store.adopt(id, "story", 1);
  f.store.writeDraft(id, "script", sample("script"));
  const before = f.store.load(id);
  const app = createLocalServer({ root: packageRoot, store: f.store, sessionFactory: createDemoSession });
  const controller = new AbortController();
  try {
    const base = await app.listen(0), project = `${base}/api/projects/${id}`;
    const diagnosis = `${project}/stages/script/versions/1/diagnosis`;
    assert.deepEqual(await (await fetch(diagnosis)).json(), { latest: null, history: [] });
    const eventResponse = await fetch(`${project}/events`, { signal: controller.signal });
    const frames: string[] = [];
    const collect = (async () => { for await (const chunk of eventResponse.body!) frames.push(new TextDecoder().decode(chunk)); })().catch(error => {
      if (error.name !== "AbortError") throw error;
    });
    assert.equal((await post(diagnosis, {})).status, 202);
    assert.equal((await post(diagnosis, {})).status, 409);
    assert.equal((await post(`${project}/stages/script/request-changes`, { version: 1, note: "等待" })).status, 409);
    const state = await idle(project);
    assert.equal(state.last_run.purpose, "diagnosis");
    assert.equal(state.last_run.stop_reason, "diagnosis_submitted");
    assert.equal(state.last_run.rejected_calls, 1);
    assert.deepEqual(f.store.load(id), before);
    controller.abort(); await collect;
    const stream = frames.join("");
    for (const text of ["run_started", "read_version", "submit_diagnosis", "原文不符", "run_ended", "diagnosis_submitted"])
      assert.ok(stream.includes(text), text);
    const first = await (await fetch(diagnosis)).json();
    assert.equal(first.latest.source, "model_reference");
    assert.equal(first.latest.diagnosis.issues.length, 1);
    assert.equal((await post(diagnosis, {})).status, 202); await idle(project);
    const second = await (await fetch(diagnosis)).json();
    assert.equal(second.history.length, 2);
    assert.notEqual(second.latest.id, first.latest.id);
    const records = new RunRecords(f.store).list(id).records;
    assert.equal(records.filter(r => r.purpose === "diagnosis" && r.stop_reason === "diagnosis_submitted").length, 2);
    assert.equal(records[0].target_version, 1);
    const items = (await (await fetch(`${project}/timeline`)).json()).items;
    assert.ok(items.some((i: { kind: string; purpose?: string; status?: string }) => i.kind === "run" && i.purpose === "diagnosis" && i.status === "done"));
    // 允许指定历史诊断；选择错误时不改审阅状态。
    for (const selection of [[], ["I99"], ["I01", "I01"]])
      assert.equal((await post(`${project}/stages/script/request-changes`, { version: 1, diagnosis_issue_ids: selection })).status, 422);
    assert.deepEqual(f.store.load(id), before);
    assert.equal((await post(`${project}/stages/script/request-changes`, { version: 1, diagnosis_id: first.latest.id, diagnosis_issue_ids: ["I01"] })).status, 200);
    const context = f.store.revisionContext(id, "script", 1);
    assert.match(context.note, /I01 位置：S02/); assert.match(context.note, /原文：/); assert.match(context.note, /处方：/);
    assert.ok(context.note.includes(first.latest.id));
    assert.equal((await post(`${project}/stages/script/run`, { revise_from: 1 })).status, 202);
    const revised = await idle(project);
    assert.deepEqual(revised.stages.script.versions, [1, 2]);
    assert.equal(revised.provenance.script[2].diagnosis.diagnosis_id, first.latest.id);
    assert.deepEqual(revised.provenance.script[2].diagnosis.issue_ids, ["I01"]);
    const v2 = f.store.readVersion(id, "script", 2);
    assert.deepEqual(v2.scenes[0], sample("script").scenes[0]);
    assert.notDeepEqual(v2.scenes[1], sample("script").scenes[1]);
    assert.deepEqual(v2.scenes[2], sample("script").scenes[2]);
    f.store.discard(id, "script", 2);
    assert.equal((await post(`${project}/stages/script/versions/2/diagnosis`, {})).status, 422);
    assert.equal((await post(`${project}/stages/script/versions/999/diagnosis`, {})).status, 422);
    assert.equal((await fetch(`${project}/stages/script/versions/1.5/diagnosis`)).status, 400);
  } finally { controller.abort(); await app.close(); f.cleanup(); }
});

test("诊断会话初始化失败也保留失败记录，并释放运行锁供人重试", async () => {
  const f = fixture(); f.store.writeDraft(f.project.id, "story", sample("story"));
  const app = createLocalServer({ root: packageRoot, store: f.store, sessionFactory: async () => { throw new Error("诊断模型初始化失败（离线测试）"); } });
  try {
    const base = await app.listen(0), project = `${base}/api/projects/${f.project.id}`;
    const url = `${project}/stages/story/versions/1/diagnosis`;
    assert.equal((await post(url, {})).status, 422);
    const record = (await (await fetch(url)).json()).latest;
    assert.ok(record, "启动失败必须留下独立诊断记录");
    assert.equal(record.stop_reason, "runtime_error");
    assert.equal(record.model, null, "会话未建成时不猜测实际模型");
    assert.match(record.errors.join(""), /初始化失败/);
    assert.equal((await (await fetch(project)).json()).running, null);
    assert.equal((await post(url, {})).status, 422, "重试不应因锁残留而返回 409");
    assert.equal((await (await fetch(url)).json()).history.length, 2);
  } finally { await app.close(); f.cleanup(); }
});
