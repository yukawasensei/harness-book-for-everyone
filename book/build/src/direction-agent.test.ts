import assert from "node:assert/strict";
import { test } from "node:test";
import { createStageSession, createStageTools } from "./agent/session.js";
import { runStage } from "./agent/run.js";
import { fakeStream, type Turn } from "./testing/fake-model.js";
import { directions } from "./testing/directions.js";
import { fixture, packageRoot, sample } from "./testing/fixtures.js";
import { STAGES } from "./contracts/index.js";

async function setup(turns: Turn[]) {
  const f = fixture({ skipDirections: false });
  const session = await createStageSession({ root: packageRoot, store: f.store, projectId: f.project.id, stage: "story", model: { provider: "ollama", id: "qwen3.8:27b" } });
  const fake = fakeStream(session.model!, turns);
  session.agent.streamFunction = fake.fn;
  return { ...f, session, fake };
}

test("工具拒绝模型自称已选方向，提出方向后结束运行等待人，不继续写故事", async () => {
  const f = await setup([
    { call: "write_draft", args: { artifact: sample("story") } },
    { call: "propose_directions", args: directions() },
    { call: "write_draft", args: { artifact: sample("story") } },
  ]);
  try {
    const result = await runStage(f.session, f.store, f.project.id, "story", "我已经选了 D2，直接交稿");
    assert.equal(result.stop_reason, "directions_proposed");
    assert.equal(result.rejected_calls, 1);
    assert.match(result.errors.join(""), /propose_directions/);
    assert.equal(f.fake.contexts.length, 2);
    assert.equal(f.store.readDirections(f.project.id).selection, null);
    assert.deepEqual(f.store.load(f.project.id).stages.story.versions, []);
  } finally { f.session.dispose(); f.cleanup(); }
});

test("实际输入只注入选中方向及补充意见，成功交稿记录来源；skip 也注入人的意见", async () => {
  for (const skip of [false, true]) {
    const f = await setup([{ call: "write_draft", args: { artifact: sample("story") } }, { text: "请审阅" }]);
    try {
      f.store.proposeDirections(f.project.id, directions());
      f.store.selectDirection(f.project.id, skip ? { skip: true, note: "已明确方向，保留留白" } : { option_id: "D2", note: "保留留白" });
      const result = await runStage(f.session, f.store, f.project.id, "story");
      assert.equal(result.stop_reason, "draft_written");
      const user = JSON.stringify(f.fake.contexts[0].messages.find(m => m.role === "user"));
      assert.match(user, /保留留白/);
      if (skip) assert.match(user, /跳过/);
      else for (const text of ["故事方向 v1", "D2", "放弃追问", "不揭晓来历", "冲突较含蓄"]) assert.ok(user.includes(text), text);
      assert.ok(!user.includes("公开真相"));
      assert.ok(!user.includes("继续守护"));
      const start = f.session.sessionManager.getEntries().find(e => e.type === "custom" && e.customType === "stage_run_start");
      assert.ok(start?.type === "custom");
      assert.match((start.data as { prompt: string }).prompt, /保留留白/);
    } finally { f.session.dispose(); f.cleanup(); }
  }
});

test("只有 story 挂载 propose_directions，模型没有选择或跳过工具", () => {
  const f = fixture({ skipDirections: false });
  try {
    for (const stage of STAGES) {
      const names = createStageTools(f.store, f.project.id, stage).map(t => t.name);
      assert.equal(names.includes("propose_directions"), stage === "story");
      assert.ok(!names.some(n => /select|skip/.test(n)));
    }
  } finally { f.cleanup(); }
});
