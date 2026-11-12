import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { ProjectDetail } from "../../src/server/protocol.js";
import { initialWorkflow } from "../../src/workflow/index.js";
import { DecisionBar, revisionMetaText } from "../src/features/artifacts/components/DecisionBar.js";
import { useReviewFlow, type ReviewFlow } from "../src/features/artifacts/hooks/use-review-flow.js";
import { submitRevision } from "../src/features/artifacts/lib/review-submit.js";

function project(): ProjectDetail {
  const stages = initialWorkflow();
  for (const stage of ["story", "script", "bible", "board"] as const) {
    stages[stage].versions = [1, 2]; stages[stage].adopted_version = 1;
    stages[stage].reviews = { 1: { status: "adopted" }, 2: { status: "pending" } }; stages[stage].status = "adopted";
  }
  return { format_version: 2, id: "target", title: "稿件", updated_at: "2026-11-12T00:00:00Z", stages,
    running: null, last_run: null, run_blocked_reasons: { story: null, script: null, bible: null, board: null } };
}
function capture(options: Partial<Parameters<typeof useReviewFlow>[0]> = {}) {
  let flow!: ReviewFlow;
  function Harness() {
    flow = useReviewFlow({ stage: "story", state: initialWorkflow().story, version: 2, loaded: true,
      busy: false, demo: false, runReason: null, onReview: async () => true, onRevise() {}, ...options });
    return <DecisionBar flow={flow} running={false} />;
  }
  return { html: renderToStaticMarkup(<Harness />), get flow() { return flow; } };
}
test("决定栏首次采用写版本与下一阶段，分镜只写采用，换版不承诺推进", () => {
  for (const [stage, expected] of [["story", "采用 v2，开始写剧本"], ["script", "采用 v2，开始写设定"], ["bible", "采用 v2，开始写分镜"], ["board", "采用 v2"]] as const) {
    const { html } = capture({ stage }); assert.match(html, /aria-label="稿件决定"/);
    assert.ok(html.includes(expected)); assert.equal((html.match(/<button/g) ?? []).length, 1); assert.doesNotMatch(html, /<p[ >]|要求修改/);
  }
  assert.match(capture({ state: project().stages.story }).html, /改用这一版/);
});
test("已采用当前版、丢弃、待修改、运行中无决定栏，加载或提交期间不能采用", () => {
  for (const status of ["adopted", "discarded", "changes_requested"] as const) {
    const state = initialWorkflow().story; state.reviews = { 2: { status } };
    if (status === "adopted") state.adopted_version = 2;
    assert.equal(capture({ state }).html, "");
  }
  assert.equal(renderToStaticMarkup(<DecisionBar flow={capture().flow} running />), "");
  assert.match(capture({ loaded: false }).html, /disabled/); assert.match(capture({ busy: true }).html, /disabled/);
});
test("采用有同步幂等门，忙态与不可审阅版本不会提交", async () => {
  let calls = 0; let complete!: (ok: boolean) => void;
  const { flow } = capture({ onReview: () => { calls++; return new Promise(resolve => { complete = resolve; }); } });
  flow.requestAdopt(); flow.requestAdopt(); assert.equal(calls, 1); complete(true); await Promise.resolve();
  for (const options of [{ busy: true }, { loaded: false }, { state: { ...initialWorkflow().story, reviews: { 2: { status: "changes_requested" as const } } } }]) {
    capture({ ...options, onReview: async () => { calls++; return true; } }).flow.requestAdopt();
  }
  assert.equal(calls, 1);
});
test("改稿摘要保留真实场号，入口切换对比并回写工作台", () => {
  assert.equal(revisionMetaText({ revise_from: 1, resubmitted: ["S02"], reused: ["S01"], removed: [] }), "基于 v1 修改 · 重交 S02");
  const src = readFileSync(new URL("../src/features/artifacts/components/ArtifactPanel.tsx", import.meta.url), "utf8");
  assert.match(src, /onCompare=\{canCompare \? \(\) => changeView\("compare"\) : undefined\}/); assert.match(src, /onViewChange\?\.\(next\)/);
});
test("指定已采用旧版及非首个待审工序：先意见后开跑，诊断 ID 保留，同步提交幂等", async () => {
  const original = globalThis.fetch; const calls: { path: string; body: Record<string, unknown> }[] = [];
  globalThis.fetch = async (input, init) => { calls.push({ path: String(input), body: JSON.parse(String(init?.body)) }); return Response.json({}); };
  try {
    const p = project(); const input = { projectId: p.id, project: p, stage: "bible" as const, version: 1, loaded: true, text: "改外貌", diagnosis: { diagnosisId: "D1", issueIds: ["DI02"] } };
    const [a, b] = await Promise.all([submitRevision(input), submitRevision(input)]);
    assert.equal(a.status, "started"); assert.deepEqual(a, b); assert.equal(calls.length, 2);
    assert.match(calls[0].path, /target\/stages\/bible\/request-changes$/);
    assert.deepEqual(calls[0].body, { thread_id: "main", version: 1, note: "改外貌", diagnosis_id: "D1", diagnosis_issue_ids: ["DI02"] });
    assert.match(calls[1].path, /target\/stages\/bible\/run$/);
    assert.deepEqual(calls[1].body, { thread_id: "main", instructions: "", revise_from: 1, confirmed: true });
  } finally { globalThis.fetch = original; }
});
test("暂存先停在选择，resume/restart 只开跑一次，待修改状态仍可提交", async () => {
  const original = globalThis.fetch; const bodies: Record<string, unknown>[] = [];
  globalThis.fetch = async (_input, init) => { bodies.push(JSON.parse(String(init?.body))); return Response.json({}); };
  try {
    for (const choice of ["resume", "restart"] as const) {
      const p = project(); p.stages.script.reviews![2] = { status: "changes_requested" };
      p.staging = { script: { count: 1, revise_from: 2, based_on: {} } };
      const result = await submitRevision({ projectId: p.id, project: p, stage: "script", version: 2, text: "重写 S02", loaded: true });
      assert.equal(result.status, "needs-staging"); if (result.status !== "needs-staging") assert.fail();
      const before = bodies.length; await Promise.all([result.continueWith(choice), result.continueWith(choice)]);
      assert.equal(bodies.length, before + 1); assert.equal(bodies.at(-1)?.staging, choice); assert.equal(bodies.at(-1)?.revise_from, 2);
    }
  } finally { globalThis.fetch = original; }
});
test("空意见、丢弃、加载、忙态、配额不发请求；接口失败不开跑且可重试", async () => {
  const original = globalThis.fetch; let calls = 0;
  globalThis.fetch = async () => { calls++; return Response.json({ error: "真实失败" }, { status: 429 }); };
  try {
    const base = { projectId: "target", project: project(), stage: "story" as const, version: 2, text: "改稿", loaded: true };
    const discarded = project(); discarded.stages.story.reviews![2] = { status: "discarded" };
    for (const changes of [{ text: " " }, { loaded: false }, { busy: true }, { project: discarded }, { runReason: "今日配额已用完（429）" }]) await assert.rejects(submitRevision({ ...base, ...changes }));
    assert.equal(calls, 0); await assert.rejects(submitRevision(base), /真实失败/); assert.equal(calls, 1);
    await assert.rejects(submitRevision(base), /真实失败/); assert.equal(calls, 2);
  } finally { globalThis.fetch = original; }
});

test("已有采用版必须先确认，不直接提交；采用接口失败后允许重试", async () => {
  let calls = 0;
  capture({ state: project().stages.story, onReview: async () => { calls++; return true; } }).flow.requestAdopt();
  assert.equal(calls, 0);
  const { flow } = capture({ onReview: async () => { calls++; return false; } });
  flow.requestAdopt(); await new Promise(resolve => setImmediate(resolve));
  flow.requestAdopt(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 2);
});
test("暂存取消不运行，释放目标后可再提交；请求保留固定会话目标", async () => {
  const original = globalThis.fetch; const calls: { path: string; body: Record<string, unknown> }[] = [];
  globalThis.fetch = async (input, init) => { calls.push({ path: String(input), body: JSON.parse(String(init?.body)) }); return Response.json({}); };
  try {
    const p = project(); p.staging = { story: { count: 1, revise_from: 2, based_on: {} } };
    const input = { projectId: p.id, project: p, stage: "story" as const, version: 2, loaded: true, text: "保留意见", threadId: "fixed-thread" };
    const result = await submitRevision(input);
    if (result.status !== "needs-staging") assert.fail();
    result.cancel(); await assert.rejects(result.continueWith("resume"), /已取消/); assert.equal(calls.length, 1);
    const next = await submitRevision(input); if (next.status !== "needs-staging") assert.fail();
    await next.continueWith("restart"); assert.equal(calls.length, 3);
    assert.ok(calls.every(call => call.body.thread_id === "fixed-thread"));
  } finally { globalThis.fetch = original; }
});
test("开跑失败如实返回，不自动重跑，意见已保存", async () => {
  const original = globalThis.fetch; const paths: string[] = [];
  globalThis.fetch = async input => { paths.push(String(input)); return paths.length === 1 ? Response.json({}) : Response.json({ error: "运行失败" }, { status: 500 }); };
  try {
    await assert.rejects(submitRevision({ projectId: "target", project: project(), stage: "board", version: 2, text: "换结尾", loaded: true }), /运行失败/);
    assert.equal(paths.length, 2); assert.match(paths[0], /request-changes$/); assert.match(paths[1], /run$/);
  } finally { globalThis.fetch = original; }
});


test("改稿摘要在故事标题元数据下，正文其它阶段也保留摘要与对比入口", async () => {
  const { ArtifactPreview } = await import("../src/features/artifacts/components/ArtifactPreview.js");
  const { sample } = await import("../../src/testing/fixtures.js");
  for (const stage of ["story", "script", "bible", "board"] as const) {
    const html = renderToStaticMarkup(<ArtifactPreview stage={stage} value={sample(stage)} revision={{ revise_from: 1, resubmitted: ["S02"], reused: [], removed: [] }} onCompare={() => {}} />);
    assert.equal((html.match(/基于 v1 修改 · 重交 S02/g) ?? []).length, 1);
    assert.ok(html.indexOf("<h2") < html.indexOf("基于 v1"));
    if (stage === "story") assert.ok(html.indexOf("目标时长") < html.indexOf("基于 v1"));
    assert.match(html, /<button[^>]*>基于 v1/);
  }
});
