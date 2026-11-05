import assert from "node:assert/strict";
import { test } from "node:test";
import { createStageSession } from "./agent/session.js";
import { runStage } from "./agent/run.js";
import { fakeStream } from "./testing/fake-model.js";
import { fixture, packageRoot, sample } from "./testing/fixtures.js";
import { brief } from "./testing/brief.js";
import { RunRecords } from "./project/run-records.js";
import type { Turn } from "./testing/fake-model.js";

test("独立起草只暴露建议工具，拒绝来源后可修正；输入含点子/当前简报，成功即停且不写故事", async () => {
  const f = fixture();
  f.store.saveBrief(f.project.id, brief());
  f.store.writeDraft(f.project.id, "story", sample("story")); f.store.adopt(f.project.id, "story", 1);
  const before = f.store.load(f.project.id);
  const session = await createStageSession({ root: packageRoot, store: f.store, projectId: f.project.id,
    stage: "story", briefDraftIdea: "关门前收到无齿钥匙", model: { provider: "ollama", id: "qwen3.8:27b" } });
  const fake = fakeStream(session.model!, [
    { call: "write_draft", args: { artifact: sample("story") } },
    { call: "suggest_brief", args: { genre: "喜剧", questions: [], sources: { genre: "user" } } },
    { call: "suggest_brief", args: { genre: "喜剧", theme: "主动告别", questions: [] } },
    { call: "suggest_brief", args: { theme: "不应保存", questions: [] } },
  ]);
  session.agent.streamFunction = fake.fn;
  try {
    assert.deepEqual(session.getActiveToolNames(), ["suggest_brief"]);
    const result = await runStage(session, f.store, f.project.id, "story");
    assert.equal(result.stop_reason, "brief_suggested");
    assert.equal(result.rejected_calls, 2); assert.equal(fake.contexts.length, 3);
    assert.equal(f.store.readBrief(f.project.id).brief?.genre, "现实主义悬疑");
    assert.equal(f.store.readBrief(f.project.id).brief?.theme, "主动告别");
    assert.equal(f.store.briefDrafts.read(f.project.id).history.length, 1);
    assert.deepEqual(f.store.load(f.project.id).stages, before.stages);
    const input = JSON.stringify(fake.contexts[0]);
    for (const text of ["关门前收到无齿钥匙", "学会等待", "suggested", "15 分钟", "只提建议", "体量", "结局", "基调"])
      assert.ok(input.includes(text), text);
    const records = new RunRecords(f.store).list(f.project.id).records;
    assert.equal(records[0].purpose, "brief_draft");
    assert.equal(records[0].stop_reason, "brief_suggested");
  } finally { session.dispose(); f.cleanup(); }
});

test("起草有界失败与预先中断不保存简报或问题，保留 stop_reason 和错误", async () => {
  const f = fixture();
  try {
    for (const aborted of [false, true]) {
      const session = await createStageSession({ root: packageRoot, store: f.store, projectId: f.project.id,
        stage: "story", briefDraftIdea: "一把钥匙", model: { provider: "ollama", id: "qwen3.8:27b" } });
      const turns: Turn[] = Array.from({ length: 10 }, () => ({ call: "suggest_brief", args: { questions: [], target_minutes: 16 } }));
      session.agent.streamFunction = fakeStream(session.model!, turns).fn;
      const controller = new AbortController();
      if (aborted) controller.abort();
      try {
        const result = await runStage(session, f.store, f.project.id, "story", "", controller.signal);
        assert.equal(result.stop_reason, aborted ? "aborted" : "max_turns");
        assert.equal(result.turns, aborted ? 0 : 8);
        assert.equal(result.rejected_calls, aborted ? 0 : 8);
        assert.deepEqual(f.store.readBrief(f.project.id).versions, []);
        assert.deepEqual(f.store.briefDrafts.read(f.project.id).history, []);
      } finally { session.dispose(); }
    }
    const records = new RunRecords(f.store).list(f.project.id).records;
    assert.ok(records.some(r => r.purpose === "brief_draft" && r.stop_reason === "max_turns" && r.has_errors));
    assert.ok(records.some(r => r.purpose === "brief_draft" && r.stop_reason === "aborted"));
  } finally { f.cleanup(); }
});
