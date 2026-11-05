import assert from "node:assert/strict";
import { test } from "node:test";
import { createLocalServer } from "./server/index.js";
import { createDemoSession } from "./server/demo.js";
import { fixture, packageRoot, sample } from "./testing/fixtures.js";
import { briefInput } from "./contracts/brief-input.js";
import { brief } from "./testing/brief.js";
import { ProjectStore } from "./project/store.js";
import { RunRecords } from "./project/run-records.js";

const post = (url: string, input: unknown) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
async function idle(url: string) {
  for (let i = 0; i < 150; i++) {
    const state = await (await fetch(url)).json();
    if (!state.running) return state;
    await new Promise(resolve => setTimeout(resolve, 30));
  }
  throw new Error("简报起草演示超时");
}

test("起草 API 离线流程：校验点子、共享锁/SSE、读取问题和简报版本，不产生审稿请求", async () => {
  const f = fixture(), id = f.project.id;
  const app = createLocalServer({ root: packageRoot, store: f.store, sessionFactory: createDemoSession });
  const controller = new AbortController();
  try {
    const base = await app.listen(0), project = `${base}/api/projects/${id}`, url = `${project}/brief/draft`;
    assert.deepEqual(await (await fetch(url)).json(), { latest: null, history: [] });
    for (const idea of [undefined, "", " ", 42, "点".repeat(8001)]) assert.equal((await post(url, { idea })).status, 400);
    assert.equal((await post(url, { idea: "钥匙", sources: {} })).status, 400);
    const response = await fetch(`${project}/events`, { signal: controller.signal });
    const frames: string[] = [];
    const collect = (async () => { for await (const chunk of response.body!) frames.push(new TextDecoder().decode(chunk)); })().catch(error => { if (error.name !== "AbortError") throw error; });
    const start = await post(url, { idea: "  停业前收到一把无齿钥匙  " });
    assert.equal(start.status, 202); assert.equal((await start.json()).purpose, "brief_draft");
    assert.equal((await post(url, { idea: "另一点子" })).status, 409);
    assert.equal((await post(`${project}/stages/story/run`, {})).status, 409);
    const put = await fetch(`${project}/brief`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(brief()) });
    assert.equal(put.status, 409);
    const state = await idle(project);
    assert.equal(state.last_run.stop_reason, "brief_suggested"); assert.equal(state.last_run.purpose, "brief_draft");
    assert.deepEqual(state.stages, f.project.stages);
    const first = (await (await fetch(url)).json()).latest;
    assert.equal(first.version, 1); assert.equal(first.brief_version, 1);
    assert.equal(first.idea, "停业前收到一把无齿钥匙"); assert.equal(first.questions.length, 2);
    assert.deepEqual(briefInput(f.store.readBrief(id).brief), {});
    assert.ok(f.store.readBrief(id).brief?.genre);
    controller.abort(); await collect;
    for (const text of ["run_started", "suggest_brief", "run_ended", "brief_suggested"]) assert.ok(frames.join("").includes(text), text);
    const timeline = (await (await fetch(`${project}/timeline`)).json()).items;
    assert.ok(timeline.some((i: { purpose?: string; status?: string }) => i.purpose === "brief_draft" && i.status === "done"));
    assert.ok(!timeline.some((i: { kind: string }) => i.kind === "review_request"));
    assert.ok(JSON.stringify(timeline).includes("起草项目简报"));
    f.store.saveBrief(id, brief());
    assert.equal((await post(url, { idea: "再次起草" })).status, 202); await idle(project);
    const history = (await (await fetch(url)).json()).history;
    assert.equal(history.length, 2); assert.equal(history[1].brief_version, 3);
    assert.equal(f.store.readBrief(id).brief?.genre, "现实主义悬疑");
    assert.equal(f.store.readBrief(id).brief?.sources.genre, "user");
    assert.deepEqual(new ProjectStore(f.dir).briefDrafts.read(id).history, history);
    const records = new RunRecords(f.store).list(id).records;
    assert.equal(records.filter(r => r.purpose === "brief_draft" && r.stop_reason === "brief_suggested").length, 2);
  } finally { controller.abort(); await app.close(); f.cleanup(); }
});

test("起草与普通工序互斥；初始化失败释放锁并保留失败运行记录", async () => {
  const f = fixture();
  let fail = false;
  const app = createLocalServer({ root: packageRoot, store: f.store, sessionFactory: options => {
    if (fail) throw new Error("离线初始化失败");
    return createDemoSession(options);
  } });
  try {
    const base = await app.listen(0), project = `${base}/api/projects/${f.project.id}`, url = `${project}/brief/draft`;
    assert.equal((await post(`${project}/stages/story/run`, {})).status, 202);
    assert.equal((await post(url, { idea: "点子" })).status, 409); await idle(project);
    fail = true;
    for (let i = 0; i < 2; i++) {
      assert.equal((await post(url, { idea: "点子" })).status, 422);
      const state = await (await fetch(project)).json();
      assert.equal(state.running, null); assert.equal(state.last_run.purpose, "brief_draft");
      assert.equal(state.last_run.stop_reason, "runtime_error");
    }
    assert.deepEqual(await (await fetch(url)).json(), { latest: null, history: [] });
    assert.deepEqual(f.store.load(f.project.id).stages.story.versions, [1]);
    assert.deepEqual(f.store.readVersion(f.project.id, "story", 1), sample("story"));
  } finally { await app.close(); f.cleanup(); }
});
