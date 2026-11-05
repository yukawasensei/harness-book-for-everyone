import assert from "node:assert/strict";
import { test } from "node:test";
import { getCurrentSystemPrompt } from "@earendil-works/pi-ai";
import { createStageSession } from "./agent/session.js";
import { runStage } from "./agent/run.js";
import { fakeStream } from "./testing/fake-model.js";
import { brief } from "./testing/brief.js";
import { fixture, packageRoot, sample } from "./testing/fixtures.js";

test("story 的真实输入与审计固定注入已确认简报，不注入建议；来源记录简报版本", async () => {
  const f = fixture(); let session;
  try {
    f.store.saveBrief(f.project.id, brief());
    session = await createStageSession({ root: packageRoot, store: f.store, projectId: f.project.id,
      stage: "story", model: { provider: "ollama", id: "qwen3.8:27b" } });
    const fake = fakeStream(session.model!, [{ call: "write_draft", args: { artifact: sample("story") } }, { text: "请审阅" }]);
    session.agent.streamFunction = fake.fn;
    assert.equal((await runStage(session, f.store, f.project.id, "story")).stop_reason, "draft_written");
    const user = fake.contexts[0].messages.find(m => m.role === "user");
    const text = JSON.stringify(user);
    for (const value of ["项目简报 v1", "现实主义悬疑", "成年观众", "无齿黄铜钥匙", "纸偶", "冷灰"])
      assert.ok(text.includes(value), value);
    for (const value of ["学会等待", "当代", "suggested", "sources"]) assert.ok(!text.includes(value), value);
    assert.match(getCurrentSystemPrompt(fake.contexts[0].messages), /简报.*冲突.*交稿说明/);
    const start = session.sessionManager.getEntries().find(e => e.type === "custom" && e.customType === "stage_run_start");
    assert.ok(start?.type === "custom");
    assert.ok((start.data as { prompt: string }).prompt.includes("[项目简报 v1]"));
    assert.deepEqual(f.store.load(f.project.id).provenance?.story?.[1].based_on, { brief: 1 });
    assert.deepEqual(session.getActiveToolNames().sort(), ["propose_directions", "read_upstream", "write_draft"]);
  } finally { session?.dispose(); f.cleanup(); }
});
