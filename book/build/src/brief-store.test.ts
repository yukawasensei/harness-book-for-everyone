import assert from "node:assert/strict";
import { test } from "node:test";
import { ProjectStore } from "./project/store.js";
import { createLocalServer } from "./server/index.js";
import { fixture, packageRoot, sample } from "./testing/fixtures.js";
import { brief } from "./testing/brief.js";

test("稀疏混合来源简报可保存，GET 返回缺失字段而不补默认值", async () => {
  const f = fixture(), app = createLocalServer({ root: packageRoot, store: f.store });
  try {
    const base = await app.listen(0), url = `${base}/api/projects/${f.project.id}/brief`;
    const partial = { genre: "悬疑", theme: "等待", must_include: ["保留悬念"],
      sources: { genre: "suggested", theme: "accepted", must_include: "user" } };
    const saved = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(partial) });
    assert.equal(saved.status, 200);
    const state = await (await fetch(url)).json();
    assert.deepEqual(state.missing_required, ["受众", "目标时长", "避免"]);
    assert.deepEqual(state.brief, partial);
    assert.deepEqual(await (await fetch(`${url}/versions/1`)).json(), partial);
  } finally { await app.close(); f.cleanup(); }
});

test("旧项目没有简报仍可读写故事；保存简报立即成为当前版本并跨实例读取历史", () => {
  const f = fixture();
  try {
    const id = f.project.id;
    assert.deepEqual(f.store.readBrief(id), { current_version: null, versions: [], brief: null,
      missing_required: ["类型", "受众", "目标时长", "主题", "必须包含", "避免"] });
    f.store.writeDraft(id, "story", sample("story"));
    assert.deepEqual(f.store.load(id).provenance?.story?.[1].based_on, {});
    assert.equal(f.store.saveBrief(id, brief()), 1);
    const changed = brief(); changed.genre = "悬疑喜剧";
    assert.equal(f.store.saveBrief(id, changed), 2);
    const reloaded = new ProjectStore(f.dir);
    assert.deepEqual(reloaded.readBrief(id), { current_version: 2, versions: [1, 2], brief: changed, missing_required: [] });
    assert.deepEqual(reloaded.readBriefVersion(id, 1), brief());
    assert.throws(() => f.store.saveBrief(id, { ...changed, target_minutes: 20 }), /15 分钟/);
    assert.deepEqual(f.store.readBrief(id).versions, [1, 2]);
    assert.throws(() => f.store.readBriefVersion(id, 0), /版本号/);
    assert.throws(() => f.store.readBriefVersion(id, 3), /不存在/);
  } finally { f.cleanup(); }
});

test("brief API 返回当前与历史；整体保存逐版递增，中文校验失败为 422", async () => {
  const f = fixture();
  const app = createLocalServer({ root: packageRoot, store: f.store });
  try {
    const base = await app.listen(0), url = `${base}/api/projects/${f.project.id}/brief`;
    assert.deepEqual(await (await fetch(url)).json(), { current_version: null, versions: [], brief: null,
      missing_required: ["类型", "受众", "目标时长", "主题", "必须包含", "避免"] });
    const put = (value: unknown) => fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) });
    assert.equal((await put(brief())).status, 200);
    const changed = brief(); changed.audience = "青年观众";
    const saved = await put(changed);
    assert.equal(saved.status, 200);
    assert.deepEqual(await saved.json(), { current_version: 2, versions: [1, 2], brief: changed, missing_required: [] });
    assert.deepEqual(await (await fetch(url)).json(), { current_version: 2, versions: [1, 2], brief: changed, missing_required: [] });
    assert.deepEqual(await (await fetch(`${url}/versions/1`)).json(), brief());
    const invalid = await put({ ...brief(), target_minutes: 16 });
    assert.equal(invalid.status, 422);
    assert.match((await invalid.json() as { error: string }).error, /故事目标时长不能超过 15 分钟/);
    assert.equal((await fetch(`${url}/versions/0`)).status, 400);
    assert.equal((await fetch(`${url}/versions/99`)).status, 422);
    assert.deepEqual(f.store.readBrief(f.project.id).versions, [1, 2]);
  } finally { await app.close(); f.cleanup(); }
});
