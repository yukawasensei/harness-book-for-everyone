import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { initialWorkflow, type Workflow } from "../../src/workflow/index.js";
import { STAGES } from "../../src/contracts/index.js";
import { pendingVersion } from "../../src/server/run-routing.js";
import type { ProjectDetail } from "../../src/server/protocol.js";
import { Composer } from "../src/features/chat/components/Composer.js";
import { ChatPane } from "../src/features/chat/components/ChatPane.js";
import { pendingMessageTarget, revisionContext, revisionDraftReducer, currentRevisionContext, sendWithRevisionContext, type RevisionDraft, type RevisionContext } from "../src/features/chat/lib/revision-context.js";
const story: RevisionContext = { projectId: "p", threadId: "thread-a", stage: "story", version: 2 };
const script: RevisionContext = { ...story, stage: "script", version: 1 };
const empty: RevisionDraft = { text: "" };
const content = { kind: "stage", stage: "story", version: 2, anchor: null, view: "preview" } as const;
function project(): ProjectDetail {
  const stages = initialWorkflow();
  for (const stage of Object.values(stages)) { stage.versions = [1, 2]; stage.adopted_version = 1; stage.reviews = { 1: { status: "adopted" }, 2: { status: "pending" } }; }
  return { id: "p", format_version: 2, title: "项目", stages, updated_at: "2026-11-12T00:00:00Z", running: null, last_run: null, run_blocked_reasons: { story: null, script: null, bible: null, board: null } };
}
test("打开版本优先显示该版；简报、运行记录或无稿件显示普通路由的待审稿；无待审不显示", () => {
  const p = project();
  assert.deepEqual(revisionContext("p", "thread-a", { ...content, stage: "script", version: 1 }, p), script);
  for (const visible of [null, { ...content, version: null }, { ...content, kind: "brief", stage: "brief" }] as const) {
    assert.deepEqual(revisionContext("p", "thread-a", visible, p), { ...story, route: "message" });
    assert.equal(revisionContext("p", "thread-a", visible, { ...p, stages: initialWorkflow() }), null);
  }
  assert.equal(revisionContext("p", "thread-a", null, null), null);
});
test("待审选择与服务端同组状态一致：工序顺序、倒序版本、采用边界及旧记录默认状态", () => {
  const cases: { name: string; stages: Workflow; expected: { stage: string; version: number } | null }[] = [];
  const add = (name: string, change: (states: Workflow) => void, expected: typeof cases[number]["expected"]) => {
    const states = initialWorkflow(); change(states); cases.push({ name, stages: states, expected });
  };
  add("空项目", () => {}, null);
  add("多工序待审先故事，故事选最新待审而非最新版本", states => {
    states.story = { status: "pending_review", versions: [1, 2, 3, 4], adopted_version: null,
      reviews: { 1: { status: "pending" }, 2: { status: "pending" }, 3: { status: "discarded" }, 4: { status: "changes_requested" } } };
    states.script = { status: "pending_review", versions: [1], adopted_version: null };
  }, { stage: "story", version: 2 });
  add("不选采用版之前的 pending", states => {
    states.story = { status: "adopted", versions: [1, 2], adopted_version: 2, reviews: { 1: { status: "pending" } } };
    states.script = { status: "pending_review", versions: [1, 2], adopted_version: null };
  }, { stage: "script", version: 2 });
  add("stale 工序仍按版本审阅状态选取", states => {
    states.bible = { status: "stale", versions: [1, 2, 3], adopted_version: 1, reviews: { 3: { status: "adopted" } } };
    states.board = { status: "pending_review", versions: [1], adopted_version: null };
  }, { stage: "bible", version: 2 });
  add("全部采用或拒绝不显示", states => {
    for (const stage of STAGES) states[stage] = { status: "adopted", versions: [1, 2, 3], adopted_version: 1,
      reviews: { 2: { status: "changes_requested" }, 3: { status: "discarded" } } };
  }, null);
  add("最后工序旧记录缺 reviews 默认 pending", states => {
    states.board = { status: "pending_review", versions: [1, 2], adopted_version: null };
  }, { stage: "board", version: 2 });
  add("按版本数组逆序而非数值排序", states => {
    states.story = { status: "pending_review", versions: [2, 1], adopted_version: null };
  }, { stage: "story", version: 1 });
  for (const item of cases) {
    const serverStage = STAGES.find(stage => pendingVersion(item.stages[stage]) !== undefined);
    const server = serverStage ? { stage: serverStage, version: pendingVersion(item.stages[serverStage])! } : null;
    assert.deepEqual(server, item.expected, item.name);
    assert.deepEqual(pendingMessageTarget(item.stages), server, item.name);
  }
});
test("未发文字冻结原目标；自动新稿不换目标，成功重新跟随，失败保留", () => {
  let state = revisionDraftReducer(empty, { type: "edit", text: "改结尾", following: story });
  assert.deepEqual(currentRevisionContext(state, script), story);
  assert.deepEqual(currentRevisionContext(state, null), story);
  assert.equal(state.text, "改结尾");
  state = revisionDraftReducer(state, { type: "sent" });
  assert.equal(state.text, ""); assert.deepEqual(currentRevisionContext(state, script), script);
  const ordinary = revisionDraftReducer(empty, { type: "edit", text: "普通消息", following: null });
  assert.equal(currentRevisionContext(ordinary, story), null);
});
test("诊断 × 仅移除问题，保留基础目标、未发文字；无诊断时不清目标", () => {
  let state = revisionDraftReducer(empty, { type: "edit", text: "补一句", following: story });
  const diagnosis = { diagnosisId: "D1", issueIds: ["DI01", "DI02"] };
  state = revisionDraftReducer(state, { type: "diagnosis", context: { ...script, diagnosis } });
  assert.equal(state.text, "补一句"); assert.deepEqual(currentRevisionContext(state, story), { ...script, diagnosis });
  state = revisionDraftReducer(state, { type: "clear-diagnosis" });
  assert.equal(state.text, "补一句"); assert.deepEqual(currentRevisionContext(state, story), script);
  assert.deepEqual(revisionDraftReducer(state, { type: "clear-diagnosis" }), state);
  const withoutText = revisionDraftReducer(empty, { type: "diagnosis", context: { ...script, diagnosis } });
  assert.deepEqual(currentRevisionContext(revisionDraftReducer(withoutText, { type: "clear-diagnosis" }), story), script);
});
test("Composer 有标签、诊断数量与短占位；运行只有停止，无快捷键说明", () => {
  const html = renderToStaticMarkup(<Composer value="" onChange={() => {}} onSend={() => {}} revision={story} onClearRevision={() => {}} />);
  assert.match(html, /修改：故事 v2/); assert.doesNotMatch(html, /清除修改上下文|移除诊断问题/); assert.match(html, /说说修改意见…/); assert.doesNotMatch(html, /Enter 发送/);
  const diagnosis = renderToStaticMarkup(<Composer value="" onChange={() => {}} onSend={() => {}} revision={{ ...story, diagnosis: { diagnosisId: "D1", issueIds: ["DI01", "DI02"] } }} onClearRevision={() => {}} />);
  assert.match(diagnosis, /修改：故事 v2 · 诊断问题 ×2/); assert.match(diagnosis, /移除诊断问题/);
  const ordinary = renderToStaticMarkup(<Composer value="" onChange={() => {}} onSend={() => {}} />);
  assert.doesNotMatch(ordinary, /修改上下文|移除诊断问题/);
  const running = renderToStaticMarkup(<Composer value="" onChange={() => {}} onSend={() => {}} running onAbort={() => {}} />);
  assert.match(running, /停止/); assert.doesNotMatch(running, />发送</);
});
test("跨栏发送显式指定原版、会话及诊断；无标签仍走普通消息", async () => {
  const original = globalThis.fetch; const calls: { path: string; body: Record<string, unknown> }[] = [];
  globalThis.fetch = async (input, init) => { calls.push({ path: String(input), body: JSON.parse(String(init?.body)) }); return Response.json({}); };
  let ordinary = "";
  try {
    const p = project();
    await sendWithRevisionContext({ text: "普通", context: null, project: p, loaded: true, sendMessage: async text => { ordinary = text; } });
    assert.equal(ordinary, "普通"); assert.equal(calls.length, 0);
    await sendWithRevisionContext({ text: "普通路由改稿", context: { ...story, route: "message" }, project: p, loaded: false, sendMessage: async text => { ordinary = text; } });
    assert.equal(ordinary, "普通路由改稿"); assert.equal(calls.length, 0);
    await sendWithRevisionContext({ text: "改旧版", context: { ...script, diagnosis: { diagnosisId: "D1", issueIds: ["DI02"] } }, project: p, loaded: true, sendMessage: async () => assert.fail() });
    assert.match(calls[0].path, /stages\/script\/request-changes$/);
    assert.deepEqual(calls[0].body, { thread_id: "thread-a", version: 1, note: "改旧版", diagnosis_id: "D1", diagnosis_issue_ids: ["DI02"] });
    assert.equal(calls[1].body.revise_from, 1);
  } finally { globalThis.fetch = original; }
});
test("普通路由标签与路径随未发文字一起冻结；失败保留、清空或成功后重新跟随", async () => {
  const following: RevisionContext = { ...story, route: "message" };
  const state = revisionDraftReducer(empty, { type: "edit", text: "改结尾", following });
  const input = { text: state.text, context: currentRevisionContext(state, script), project: project(), loaded: false,
    sendMessage: async () => { throw new Error("普通路由发送失败"); } };
  await assert.rejects(sendWithRevisionContext(input), /普通路由发送失败/);
  assert.equal(state.text, "改结尾"); assert.deepEqual(currentRevisionContext(state, script), following);
  assert.deepEqual(currentRevisionContext(revisionDraftReducer(state, { type: "sent" }), script), script);
  assert.deepEqual(currentRevisionContext(revisionDraftReducer(state, { type: "edit", text: "", following: script }), script), script);
});
test("全采用和待修改可改稿；加载、丢弃、配额及接口失败不回退普通消息", async () => {
  const original = globalThis.fetch; let calls = 0;
  globalThis.fetch = async () => { calls++; return Response.json({}); };
  const sendMessage = async () => assert.fail("不能回退普通消息");
  try {
    const p = project();
    for (const stage of Object.values(p.stages)) { stage.status = "adopted"; stage.adopted_version = 2; stage.reviews![2] = { status: "adopted" }; }
    const input = { text: "改", context: story, project: p, loaded: true, sendMessage };
    await sendWithRevisionContext(input);
    p.stages.story.reviews![2] = { status: "changes_requested" }; await sendWithRevisionContext(input);
    const before = calls;
    await assert.rejects(sendWithRevisionContext({ ...input, loaded: false }), /加载/);
    p.stages.story.reviews![2] = { status: "discarded" }; await assert.rejects(sendWithRevisionContext(input)); assert.equal(calls, before);
    p.stages.story.reviews![2] = { status: "pending" }; p.run_blocked_reasons.story = "今日配额已用完";
    await assert.rejects(sendWithRevisionContext(input), /配额/);
    p.run_blocked_reasons.story = null;
    globalThis.fetch = async () => Response.json({ error: "提交失败" }, { status: 500 });
    await assert.rejects(sendWithRevisionContext(input), /提交失败/);
  } finally { globalThis.fetch = original; }
});
test("暂存 resume/restart 捕获原目标，取消不运行", async () => {
  const original = globalThis.fetch; const calls: Record<string, unknown>[] = [];
  globalThis.fetch = async (_input, init) => { calls.push(JSON.parse(String(init?.body))); return Response.json({}); };
  try {
    for (const choice of ["resume", "restart", "cancel"] as const) {
      const p = project(); p.staging = { story: { count: 1, revise_from: 2, based_on: {} } };
      const result = await sendWithRevisionContext({ text: "改", context: story, project: p, loaded: true, sendMessage: async () => assert.fail() });
      if (result?.status !== "needs-staging") assert.fail(); const before = calls.length;
      if (choice === "cancel") { result.cancel(); assert.equal(calls.length, before); }
      else { await result.continueWith(choice); assert.equal(calls.length, before + 1); assert.equal(calls.at(-1)?.staging, choice); assert.equal(calls.at(-1)?.revise_from, 2); }
    }
  } finally { globalThis.fetch = original; }
});
test("中栏旧稿弱化仍能打开，仅输入框有停止，不显示健康连接文案", () => {
  const p = project(); p.running = { id: "run", stage: "story", started_at: p.updated_at, abort_requested: false };
  const client = new QueryClient();
  try {
    const html = renderToStaticMarkup(<QueryClientProvider client={client}><ChatPane project={p} running items={[
      { id: "review", kind: "review_request", stage: "story", version: 1, at: p.updated_at },
    ]} placeholder="描述你的想法…" connectionLabel="实时事件已连接" onSend={() => {}} onAbort={() => {}} /></QueryClientProvider>);
    assert.match(html, /已被取代/); assert.match(html, /打开/);
    assert.equal((html.match(/>停止</g) ?? []).length, 1); assert.doesNotMatch(html, /实时事件已连接|中断当前工序/);
  } finally { client.clear(); }
});


test("抽屉在 App 挂载并使用内嵌记录详情，诊断回填绑定抽屉目标", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../src/app/App.tsx", import.meta.url), "utf8");
  assert.match(src, /onOpenRunChecks=\{setRunChecks\}/);
  const drawer = src.slice(src.indexOf("<RunChecksDrawer"), src.indexOf("function ProjectWorkspace"));
  assert.doesNotMatch(drawer, /onOpenRunRecord/);
  assert.match(drawer, /stage: runChecks.stage/); assert.match(drawer, /issueIds: payload.issue_ids/);
  assert.doesNotMatch(src, /RedesignPrototype|redesign=/);
});
