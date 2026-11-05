import assert from "node:assert/strict";
import { test } from "node:test";
import { createLocalServer } from "./server/index.js";
import { createDemoSession } from "./server/demo.js";
import type { TimelineItem } from "./server/protocol.js";
import { fixture, packageRoot } from "./testing/fixtures.js";

async function waitForIdle(url: string) {
  for (let i = 0; i < 200; i++) {
    const state = await (await fetch(url)).json();
    if (!state.running) return state;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error("演示运行未结束");
}

test("方向 API 与离线演示：提出三方向 → 人选 D2 → 正式故事；时间线可识别方向且不标失败", async () => {
  const f = fixture({ skipDirections: false });
  const app = createLocalServer({ root: packageRoot, store: f.store, sessionFactory: createDemoSession });
  try {
    const base = await app.listen(0), project = `${base}/api/projects/${f.project.id}`;
    const url = `${project}/stages/story/directions`;
    const post = (path: string, input: unknown) => fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
    const initial = await (await fetch(url)).json();
    assert.equal(initial.direction_set, null);
    assert.equal((await post(`${project}/stages/story/run`, {})).status, 202);
    assert.equal((await post(`${url}/select`, { skip: true })).status, 409);
    const proposal = await waitForIdle(project);
    assert.equal(proposal.last_run.stop_reason, "directions_proposed");
    assert.deepEqual(proposal.stages.story.versions, []);
    const proposed = await (await fetch(url)).json();
    assert.equal(proposed.direction_set.options.length, 3);
    assert.equal(proposed.direction_set.based_on.brief, 1);
    assert.equal(proposed.selection, null);
    for (const input of [{ option_id: "D9" }, { skip: false }, { skip: true, option_id: "D1" }])
      assert.equal((await post(`${url}/select`, input)).status, 422);
    const selected = await post(`${url}/select`, { option_id: "D2", note: "保留停顿" });
    assert.equal(selected.status, 200);
    assert.equal((await selected.json()).selection.selected_option_id, "D2");
    assert.equal((await post(`${project}/stages/story/run`, {})).status, 202);
    const written = await waitForIdle(project);
    assert.equal(written.last_run.stop_reason, "draft_written");
    assert.equal(written.provenance.story[1].selected_option_id, "D2");
    assert.equal(written.provenance.story[1].based_on.direction_set, 1);
    const items = (await (await fetch(`${project}/timeline`)).json()).items as TimelineItem[];
    assert.ok(items.some(i => i.kind === "assistant_note" && i.direction_set === 1 && i.notice_kind === "info"));
    assert.ok(items.some(i => i.kind === "run" && i.stop_reason === "directions_proposed" && i.status === "done"));
    assert.ok(!items.some(i => i.kind === "assistant_note" && i.notice_kind === "error"));
    assert.equal((await post(`${url}/select`, { skip: true, note: "已有明确方向" })).status, 200);
    assert.equal((await (await fetch(url)).json()).selection.skipped, true);
    assert.equal((await fetch(`${project}/stages/bible/directions`)).status, 404);
  } finally { await app.close(); f.cleanup(); }
});
