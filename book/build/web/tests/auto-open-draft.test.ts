import assert from "node:assert/strict";
import { test } from "node:test";
import { STAGES, type Stage } from "../../src/contracts/index.js";
import type { ProjectDetail } from "../../src/server/protocol.js";
import { initialWorkflow } from "../../src/workflow/index.js";
import { composerPlaceholder, newDraftRequests } from "../src/features/chat/hooks/use-project-workspace.js";
import { defaultTabsState, openArtifactInState } from "../src/features/workbench/lib/tabs.js";

function project(): ProjectDetail {
  return {
    id: "p1", title: "短片", format_version: 2, stages: initialWorkflow(),
    updated_at: "2026-11-05T00:00:00.000Z", running: null, last_run: null,
    run_blocked_reasons: { story: null, script: null, bible: null, board: null },
  };
}

function withDraft(previous: ProjectDetail, stage: Stage, version: number): ProjectDetail {
  const next = structuredClone(previous);
  next.stages[stage].versions.push(version);
  next.stages[stage].reviews = { ...next.stages[stage].reviews, [version]: { status: "pending" } };
  return next;
}

test("首次加载或切换项目时不自动打开已有稿件", () => {
  const existing = withDraft(project(), "story", 1);
  assert.deepEqual(newDraftRequests(null, existing), []);
  assert.deepEqual(newDraftRequests({ ...project(), id: "other" }, existing), []);
});

for (const stage of STAGES) {
  test(`${stage} 新稿写入后打开该工序的新版本预览`, () => {
    const before = project();
    const next = withDraft(before, stage, 1);
    assert.deepEqual(newDraftRequests(before, next), [{ stage, version: 1, anchor: null, view: "preview" }]);
    assert.deepEqual(before.stages[stage].versions, []);
  });
}

test("重交稿后退出对比并清除旧锚点，手动切到其他标签也会聚焦新稿", () => {
  const before = withDraft(project(), "script", 1);
  before.stages.script.adopted_version = 1;
  before.stages.script.status = "adopted";
  const next = withDraft(before, "script", 2);
  let tabs = openArtifactInState(defaultTabsState(), { stage: "script", version: 1, anchor: "S02", view: "compare" });
  const oldEpoch = tabs.tabs.find(tab => tab.kind === "artifact" && tab.stage === "script");
  assert.ok(oldEpoch?.kind === "artifact");
  for (const otherTab of [false, true]) {
    if (otherTab) tabs = openArtifactInState(tabs, { stage: "bible", version: 1 });
    for (const request of newDraftRequests(before, next)) tabs = openArtifactInState(tabs, request);
    assert.equal(tabs.activeId, "artifact:script");
    const active = tabs.tabs.find(tab => tab.id === tabs.activeId);
    assert.ok(active?.kind === "artifact");
    assert.equal(active.version, 2);
    assert.equal(active.view, "preview");
    assert.equal(active.anchor, null);
    assert.ok(active.viewEpoch! > oldEpoch.viewEpoch!);
  }
});

test("实时快照与交稿结束快照只打开一次，重复轮询和审阅操作不重开", () => {
  const before = project();
  const written = withDraft(before, "story", 1);
  assert.equal(newDraftRequests(before, written).length, 1);
  const ended = structuredClone(written);
  ended.last_run = { id: "run1", stage: "story", started_at: ended.updated_at,
    abort_requested: false, stop_reason: "draft_written", errors: [] };
  assert.deepEqual(newDraftRequests(written, ended), []);
  assert.deepEqual(newDraftRequests(ended, structuredClone(ended)), []);
  const adopted = structuredClone(ended);
  adopted.stages.story.adopted_version = 1;
  adopted.stages.story.status = "adopted";
  assert.deepEqual(newDraftRequests(ended, adopted), []);
});

test("断线后快照补回交稿，选择最新版本；方向停靠及失败不打开旧稿", () => {
  const before = withDraft(project(), "story", 1);
  const recovered = withDraft(withDraft(before, "story", 2), "story", 3);
  assert.deepEqual(newDraftRequests(before, recovered), [{ stage: "story", version: 3, anchor: null, view: "preview" }]);
  for (const stop_reason of ["directions_proposed", "no_draft", "aborted", "model_error"] as const) {
    const next = structuredClone(before);
    next.last_run = { id: "run2", stage: "story", started_at: next.updated_at,
      abort_requested: false, stop_reason, errors: [] };
    assert.deepEqual(newDraftRequests(before, next), []);
  }
});

test("composerPlaceholder：全部采用后换完成态占位，其余保持原样", () => {
  assert.equal(
    composerPlaceholder(null),
    "描述你想拍的短片，例如题材、主角或一个画面…",
  );
  const base = project();
  assert.equal(
    composerPlaceholder(base),
    "描述你想拍的短片，例如题材、主角或一个画面…",
  );
  const pending = structuredClone(base);
  pending.stages.story.status = "pending_review";
  assert.equal(
    composerPlaceholder(pending),
    "直接输入修改意见，例如：把第二场的对话改得更紧凑…",
  );
  const running = structuredClone(base);
  running.running = {
    id: "run1", stage: "story", started_at: base.updated_at, abort_requested: false,
  };
  assert.equal(composerPlaceholder(running), "正在生成草稿，请稍候…");
  const done = structuredClone(base);
  for (const stage of STAGES) {
    done.stages[stage].status = "adopted";
    done.stages[stage].adopted_version = 1;
  }
  assert.equal(
    composerPlaceholder(done),
    "全部完成。可以导出分镜板，或写下想改的地方",
  );
});
