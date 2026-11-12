import assert from "node:assert/strict";
import { test } from "node:test";
import { createStageSession } from "./agent/session.js";
import { runStage } from "./agent/run.js";
import { fakeStream, type Turn } from "./testing/fake-model.js";
import { fixture, packageRoot, sample } from "./testing/fixtures.js";
import { DEMO_BRIEF } from "./server/demo-brief.js";
import { createDemoSession } from "./server/demo.js";

const issue = { issue_id: "I01", dimension: "structure", location: "S02", quote: "不存在的原文", problem: "选择不明确", cause: "只被动等待", fix: "先征求意愿再等待", severity: "major" };
test("离线故事 v1/v2 诊断含可定位原文的问题，真实校验通过且不改稿件或审阅", async () => {
  const f = fixture();
  try {
    for (const version of [1, 2]) {
      const options = { root: packageRoot, store: f.store, projectId: f.project.id, stage: "story" as const };
      const draft = await createDemoSession({ ...options, ...(version === 2 ? { reviseFrom: 1 } : {}) });
      try {
        assert.equal((await runStage(draft, f.store, f.project.id, "story")).stop_reason, "draft_written");
      } finally { draft.dispose(); }
      const before = f.store.load(f.project.id);
      const target = f.store.readVersion(f.project.id, "story", version);
      if (version === 2) assert.match(target.logline, /老站长/);
      const session = await createDemoSession({ ...options, diagnosisVersion: version });
      try {
        const result = await runStage(session, f.store, f.project.id, "story");
        assert.equal(result.stop_reason, "diagnosis_submitted", result.errors.join("\n"));
        assert.equal(result.rejected_calls, 0);
        assert.deepEqual(result.errors, []);
        const saved = f.store.readDiagnoses(f.project.id, "story", version).latest!;
        assert.deepEqual(saved.read_scope, [{ stage: "story", version }]);
        const issues = saved.diagnosis!.issues;
        assert.ok(issues.length >= 1 && issues.length <= 2);
        for (const item of issues) {
          const match = /^beats\[(\d+)\]$/.exec(item.location);
          assert.ok(match, item.location);
          assert.ok(target.beats[Number(match[1])].includes(item.quote));
        }
        assert.deepEqual(f.store.load(f.project.id), before);
      } finally { session.dispose(); }
    }
  } finally { f.cleanup(); }
});
async function setup(turns: Turn[]) {
  const f = fixture();
  f.store.saveBrief(f.project.id, DEMO_BRIEF);
  f.store.writeDraft(f.project.id, "story", sample("story")); f.store.adopt(f.project.id, "story", 1);
  f.store.writeDraft(f.project.id, "script", sample("script"));
  f.store.saveRating(f.project.id, "script", 1, { scores: { structure: 3 } });
  const before = f.store.load(f.project.id);
  const session = await createStageSession({ root: packageRoot, store: f.store, projectId: f.project.id,
    stage: "script", diagnosisVersion: 1, model: { provider: "ollama", id: "qwen3.8:27b" } });
  const fake = fakeStream(session.model!, turns); session.agent.streamFunction = fake.fn;
  return { ...f, session, fake, before };
}

test("独立诊断只暴露三工具；拒绝写产物，错引修正后保存且不改人工评分/审阅/版本", async () => {
  const f = await setup([
    { call: "write_draft", args: { artifact: sample("story") } },
    { call: "read_version", args: {} },
    { call: "submit_diagnosis", args: { diagnosis: { summary: "选择需要明确", issues: [issue] } } },
    { call: "read_upstream", args: { stage: "story" } },
    { call: "submit_diagnosis", args: { diagnosis: { summary: "选择需要明确", issues: [{ ...issue, quote: sample("script").scenes[1].lines[0].text }] } } },
    { call: "write_scene", args: { scene: sample("script").scenes[0] } },
  ]);
  try {
    assert.deepEqual(f.session.getActiveToolNames().sort(), ["read_upstream", "read_version", "submit_diagnosis"]);
    const result = await runStage(f.session, f.store, f.project.id, "script");
    assert.equal(result.stop_reason, "diagnosis_submitted");
    assert.equal(result.rejected_calls, 2);
    assert.equal(f.fake.contexts.length, 5);
    assert.match(result.errors.join(""), /原文不符/);
    assert.deepEqual(f.store.load(f.project.id), f.before);
    const saved = f.store.readDiagnoses(f.project.id, "script", 1);
    assert.equal(saved.history.length, 1);
    assert.equal(saved.latest?.source, "model_reference");
    assert.equal(saved.latest?.model, "ollama/qwen3.8:27b");
    assert.equal(saved.latest?.rubric_version, "human-v1/diagnosis-v1");
    assert.deepEqual(saved.latest?.read_scope, [{ stage: "script", version: 1 }, { stage: "story", version: 1 }]);
    assert.ok(saved.latest!.duration_ms >= 0);
    assert.equal(saved.latest?.diagnosis?.issues[0].issue_id, "I01");
    const input = JSON.stringify(f.fake.contexts[0].messages);
    assert.match(input, /项目简报|Project brief/);
    assert.match(input, /因果|人物选择|场景功能/);
    assert.match(input, /仅参考/);
  } finally { f.session.dispose(); f.cleanup(); }
});

test("诊断反复错引达到轮数上限：失败原因保留，不能保存未校验问题", async () => {
  const f = await setup([
    { call: "read_version", args: {} },
    ...Array.from({ length: 20 }, () => ({ call: "submit_diagnosis", args: { diagnosis: { summary: "检查", issues: [issue] } } })),
  ]);
  try {
    const result = await runStage(f.session, f.store, f.project.id, "script");
    assert.equal(result.stop_reason, "max_turns");
    assert.equal(result.turns, 8);
    assert.equal(result.rejected_calls, 7);
    const saved = f.store.readDiagnoses(f.project.id, "script", 1).latest!;
    assert.equal(saved.diagnosis, null);
    assert.equal(saved.stop_reason, "max_turns");
    assert.match(saved.errors.join(""), /原文不符/);
    assert.deepEqual(f.store.load(f.project.id), f.before);
  } finally { f.session.dispose(); f.cleanup(); }
});

test("允许空问题清单；中断保留独立失败记录；两者都不改变审阅", async () => {
  const f = await setup([{ call: "read_version", args: {} }, { call: "submit_diagnosis", args: { diagnosis: { summary: "已读范围内未发现有证据的问题", issues: [] } } }]);
  try {
    const done = await runStage(f.session, f.store, f.project.id, "script");
    assert.equal(done.stop_reason, "diagnosis_submitted");
    assert.deepEqual(f.store.readDiagnoses(f.project.id, "script", 1).latest!.diagnosis!.issues, []);
    const session = await createStageSession({ root: packageRoot, store: f.store, projectId: f.project.id,
      stage: "script", diagnosisVersion: 1, model: { provider: "ollama", id: "qwen3.8:27b" } });
    const controller = new AbortController(); controller.abort();
    try {
      const stopped = await runStage(session, f.store, f.project.id, "script", "", controller.signal);
      assert.equal(stopped.stop_reason, "aborted");
      const history = f.store.readDiagnoses(f.project.id, "script", 1).history;
      assert.equal(history.length, 2); assert.equal(history[1].diagnosis, null);
      assert.deepEqual(history[1].read_scope, []);
      assert.deepEqual(f.store.load(f.project.id), f.before);
    } finally { session.dispose(); }
  } finally { f.session.dispose(); f.cleanup(); }
});
