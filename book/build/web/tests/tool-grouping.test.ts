import assert from "node:assert/strict";
import { test } from "node:test";
import {
  extractShortSummary,
  formatToolsSummary,
  formatStepDuration,
  buildStepGroupTitle,
  TOOL_NAMES,
} from "../src/features/chat/lib/tool-step-models.js";
import { createStageTools } from "../../src/agent/session.js";
import { DiagnosisTask } from "../../src/agent/diagnosis.js";
import { BriefDraftTask } from "../../src/agent/brief-draft.js";
import { STAGES } from "../../src/contracts/index.js";
import { fixture, sample } from "../../src/testing/fixtures.js";

test("工具中文名覆盖阶段工具与诊断工具，分镜提交与删除命名统一", () => {
  const f = fixture();
  try {
    f.store.writeDraft(f.project.id, "story", sample("story"));
    const stageNames = new Set(STAGES.flatMap(stage => createStageTools(f.store, f.project.id, stage).map(tool => tool.name)));
    const diagnosisNames = new Set(new DiagnosisTask(f.store, f.project.id, "story", 1).tools().map(tool => tool.name));
    const briefNames = new Set(new BriefDraftTask(f.store, f.project.id, "一把钥匙").tools().map(tool => tool.name));
    assert.deepEqual(Object.keys(TOOL_NAMES).sort(), [...new Set([...stageNames, ...diagnosisNames, ...briefNames])].sort());
    assert.equal(TOOL_NAMES.write_scene_shots, "提交单场分镜");
    assert.equal(TOOL_NAMES.remove_scene_shots, "删除单场分镜");
    assert.equal(TOOL_NAMES.read_version, "读取被评版本");
    assert.equal(TOOL_NAMES.submit_diagnosis, "提交诊断（仅参考）");
  } finally { f.cleanup(); }
});
import {
  groupTranscriptItems,
  groupLiveRows,
} from "../src/features/chat/lib/group-tool-steps.js";
import type { TimelineRow } from "../src/features/chat/lib/append-event.js";

test("formatToolsSummary：工具名压缩连续相同工具为 ×N 并顿号连接", () => {
  assert.equal(formatToolsSummary([]), "");
  assert.equal(formatToolsSummary([{ displayName: "读取上游产物" }]), "读取上游产物");
  assert.equal(
    formatToolsSummary([
      { displayName: "读取上游产物" },
      { displayName: "提交单场剧本" },
      { displayName: "提交单场剧本" },
      { displayName: "提交单场剧本" },
      { displayName: "汇总草稿" },
    ]),
    "读取上游产物、提交单场剧本 ×3、汇总草稿",
  );
  assert.equal(
    formatToolsSummary([
      { displayName: "提交单场分镜" },
      { displayName: "提交单场分镜" },
    ]),
    "提交单场分镜 ×2",
  );
});

test("extractShortSummary：从参数或摘要提取场号、镜头号与阶段", () => {
  assert.equal(extractShortSummary("write_scene", { scene_id: "S01" }), "S01");
  assert.equal(extractShortSummary("write_scene", JSON.stringify({ scene: { scene_id: "S02" } })), "S02");
  assert.equal(extractShortSummary("write_scene_shots", '{"scene_id":"S03"}'), "S03");
  assert.equal(extractShortSummary("write_shot_prompt", { shot_id: "S01-01" }), "S01-01");
  assert.equal(extractShortSummary("read_upstream", { stage: "story" }), "故事");
  assert.equal(extractShortSummary("write_draft", { stage: "script", version: 1 }), "剧本 v1");
  assert.equal(extractShortSummary("unknown", null), undefined);
});

test("buildStepGroupTitle：完成态、运行态与自动修正文案", () => {
  const steps = [
    { id: "1", name: "read_upstream", displayName: "读取上游产物", status: "success" as const },
    { id: "2", name: "write_scene", displayName: "提交单场剧本", status: "success" as const },
    { id: "3", name: "write_scene", displayName: "提交单场剧本", status: "success" as const },
    { id: "4", name: "write_scene", displayName: "提交单场剧本", status: "success" as const },
    { id: "5", name: "finalize_draft", displayName: "汇总草稿", status: "success" as const },
  ];
  assert.equal(
    buildStepGroupTitle({ steps, status: "success", rejectedCount: 0 }),
    "已完成 5 步 · 读取上游产物、提交单场剧本 ×3、汇总草稿",
  );

  // 运行态显示当前步骤与进行中
  const runningSteps = [
    { id: "1", name: "read_upstream", displayName: "读取上游产物", status: "success" as const },
    { id: "2", name: "write_scene", displayName: "提交单场剧本", status: "running" as const },
  ];
  assert.equal(
    buildStepGroupTitle({ steps: runningSteps, status: "running", rejectedCount: 0 }),
    "正在执行第 2 步 · 提交单场剧本",
  );

  // 自动修正带 warning 文案
  const correctedSteps = [
    { id: "1", name: "read_upstream", displayName: "读取上游产物", status: "success" as const },
    { id: "2", name: "write_scene", displayName: "提交单场剧本", status: "error" as const },
    { id: "3", name: "write_scene", displayName: "提交单场剧本", status: "success" as const },
    { id: "4", name: "finalize_draft", displayName: "汇总草稿", status: "success" as const },
  ];
  assert.equal(
    buildStepGroupTitle({ steps: correctedSteps, status: "warning", rejectedCount: 1, hasSelfCorrection: true }),
    "已完成 4 步 · 读取上游产物、提交单场剧本 ×2、汇总草稿 · 其中 1 步被拒绝，已自动修正",
  );

  // 失败未修正态
  assert.equal(
    buildStepGroupTitle({ steps: correctedSteps, status: "error", rejectedCount: 1 }),
    "已完成 3 步 · 读取上游产物、提交单场剧本 ×2、汇总草稿 · 其中 1 步被拒绝",
  );
});

test("groupTranscriptItems：相邻工具合并为一个步骤组，独立文本保留在组外", () => {
  const segments = groupTranscriptItems("run-1", [
    { type: "text", text: "开场准备" },
    { type: "tool", name: "read_upstream", label: "读取上游产物", args_summary: "{}", ok: true },
    { type: "tool", name: "write_scene", label: "提交单场剧本", args_summary: '{"scene_id":"S01"}', ok: true },
    { type: "tool", name: "write_scene", label: "提交单场剧本", args_summary: '{"scene_id":"S02"}', ok: true },
    { type: "tool", name: "write_scene", label: "提交单场剧本", args_summary: '{"scene_id":"S03"}', ok: true },
    { type: "tool", name: "finalize_draft", label: "汇总草稿", args_summary: "{}", ok: true },
    { type: "text", text: "草稿编写完成，请审阅" },
  ]);

  assert.equal(segments.length, 3);
  assert.equal(segments[0].kind, "text");
  if (segments[0].kind === "text") assert.equal(segments[0].text, "开场准备");

  assert.equal(segments[1].kind, "tool_group");
  if (segments[1].kind === "tool_group") {
    const { group } = segments[1];
    assert.equal(group.status, "success");
    assert.equal(group.steps.length, 5);
    assert.equal(group.rejectedCount, 0);
    assert.equal(group.title, "已完成 5 步 · 读取上游产物、提交单场剧本 ×3、汇总草稿");
    assert.equal(group.steps[1].shortSummary, "S01");
    assert.equal(group.steps[2].shortSummary, "S02");
    assert.equal(group.steps[3].shortSummary, "S03");
  }

  assert.equal(segments[2].kind, "text");
  if (segments[2].kind === "text") assert.equal(segments[2].text, "草稿编写完成，请审阅");
});

test("groupTranscriptItems：自我修正段与前后工具合并入同一组，并标记 warning 与自动修正", () => {
  const segments = groupTranscriptItems("run-2", [
    { type: "tool", name: "read_upstream", label: "读取上游产物", args_summary: "{}", ok: true },
    { type: "tool", name: "write_scene", label: "提交单场剧本", args_summary: '{"scene_id":"S01"}', ok: false, error: "缺少说话人" },
    { type: "text", text: "我补齐说话人" },
    { type: "tool", name: "write_scene", label: "提交单场剧本", args_summary: '{"scene_id":"S01"}', ok: true },
    { type: "tool", name: "finalize_draft", label: "汇总草稿", args_summary: "{}", ok: true },
  ]);

  assert.equal(segments.length, 1);
  assert.equal(segments[0].kind, "tool_group");
  if (segments[0].kind === "tool_group") {
    const { group } = segments[0];
    assert.equal(group.status, "warning");
    assert.equal(group.rejectedCount, 1);
    assert.equal(group.steps.length, 4);
    assert.match(group.title, /其中 1 步被拒绝，已自动修正/);
    assert.match(group.title, /读取上游产物、提交单场剧本 ×2、汇总草稿/);
    assert.ok(group.selfCorrection);
    assert.match(group.selfCorrection.reason, /缺少说话人/);
    assert.equal(group.steps[1].status, "error");
    assert.equal(group.steps[2].status, "success");
    assert.equal(group.steps[2].isSelfCorrectionRetry, true);
  }
});

test("groupTranscriptItems：submit_diagnosis 被拒后同次成功识别为已纠正，组状态非 error", () => {
  const segments = groupTranscriptItems("run-diag", [
    { type: "tool", name: "read_version", label: "读取被评版本", args_summary: "{}", ok: true },
    {
      type: "tool",
      name: "submit_diagnosis",
      label: "提交诊断（仅参考）",
      args_summary: "{}",
      ok: false,
      error: "I01 原文不符：quote 必须是 S02 位置文本的原文子串（仅规范化空白）",
    },
    { type: "text", text: "刚才引用未通过原文校验，现在使用第二场实际原文重新提交。" },
    { type: "tool", name: "submit_diagnosis", label: "提交诊断（仅参考）", args_summary: "{}", ok: true },
  ]);

  assert.equal(segments.length, 1);
  assert.equal(segments[0].kind, "tool_group");
  if (segments[0].kind === "tool_group") {
    const { group } = segments[0];
    assert.equal(group.status, "warning");
    assert.notEqual(group.status, "error");
    assert.equal(group.rejectedCount, 1);
    assert.equal(group.steps.length, 3);
    assert.match(group.title, /其中 1 步被拒绝，已自动修正/);
    assert.ok(group.selfCorrection);
    assert.match(group.selfCorrection.reason, /原文不符/);
    assert.equal(group.steps[1].status, "error");
    assert.equal(group.steps[1].error, "I01 原文不符：quote 必须是 S02 位置文本的原文子串（仅规范化空白）");
    assert.equal(group.steps[2].status, "success");
    assert.equal(group.steps[2].isSelfCorrectionRetry, true);
  }
});

test("groupLiveRows：实时流式状态聚合运行中步骤组", () => {
  const rows: TimelineRow[] = [
    { kind: "text", id: "t1", text: "好的，开始执行" },
    { kind: "tool", id: "tool-1", name: "read_upstream", args: { stage: "story" }, status: "success" },
    { kind: "tool", id: "tool-2", name: "write_scene", args: { scene_id: "S01" }, status: "running" },
  ];
  const segments = groupLiveRows(rows);
  assert.equal(segments.length, 2);
  assert.equal(segments[0].kind, "text");
  assert.equal(segments[1].kind, "tool_group");
  if (segments[1].kind === "tool_group") {
    const { group } = segments[1];
    assert.equal(group.status, "running");
    assert.equal(group.steps.length, 2);
    assert.equal(group.title, "正在执行第 2 步 · 提交单场剧本");
    assert.equal(group.steps[0].shortSummary, "故事");
    assert.equal(group.steps[1].shortSummary, "S01");
    assert.equal(group.duration, undefined);
  }
});

test("formatStepDuration：正耗时格式化为 Xs，零/无效不输出", () => {
  assert.equal(formatStepDuration(2832), "2.8s");
  assert.equal(formatStepDuration(100), "0.1s");
  assert.equal(formatStepDuration(0), undefined);
  assert.equal(formatStepDuration(-1), undefined);
  assert.equal(formatStepDuration(null), undefined);
  assert.equal(formatStepDuration(undefined), undefined);
});

test("groupTranscriptItems：单步完成组用 started_at→ended_at 算用时；无起止不显示、不用整轮 run 耗时凑数", () => {
  const singleTimed = groupTranscriptItems("run-single", [
    {
      type: "tool",
      name: "propose_directions",
      label: "提出故事方向",
      args_summary: "{}",
      ok: true,
      started_at: "2026-11-12T11:00:00.000Z",
      ended_at: "2026-11-12T11:00:00.719Z",
    },
  ], { durationMs: 9999 });
  assert.equal(singleTimed.length, 1);
  assert.equal(singleTimed[0]?.kind, "tool_group");
  if (singleTimed[0]?.kind === "tool_group") {
    assert.equal(singleTimed[0].group.duration, "0.7s");
    assert.equal(singleTimed[0].group.steps[0]?.startedAt, "2026-11-12T11:00:00.000Z");
    assert.equal(singleTimed[0].group.steps[0]?.endedAt, "2026-11-12T11:00:00.719Z");
  }

  const tools = [
    { type: "tool" as const, name: "read_upstream", label: "读取上游产物", args_summary: "{}", ok: true },
    { type: "tool" as const, name: "write_draft", label: "提交草稿", args_summary: "{}", ok: true },
  ];
  const withRunOnly = groupTranscriptItems("run-dur", tools, { durationMs: 2832 });
  assert.equal(withRunOnly[0]?.kind, "tool_group");
  if (withRunOnly[0]?.kind === "tool_group") assert.equal(withRunOnly[0].group.duration, undefined);

  const without = groupTranscriptItems("run-no", tools);
  assert.equal(without[0]?.kind, "tool_group");
  if (without[0]?.kind === "tool_group") assert.equal(without[0].group.duration, undefined);
});

test("groupTranscriptItems：多工具组各自用组内 min(start)→max(end)，不把整轮 run 耗时填到每一组", () => {
  const segments = groupTranscriptItems("run-multi", [
    {
      type: "tool",
      name: "propose_directions",
      label: "提出故事方向",
      args_summary: "{}",
      ok: true,
      started_at: "2026-11-12T11:00:00.000Z",
      ended_at: "2026-11-12T11:00:00.500Z",
    },
    { type: "text", text: "请选择方向" },
    {
      type: "tool",
      name: "write_draft",
      label: "提交草稿",
      args_summary: "{}",
      ok: true,
      started_at: "2026-11-12T11:00:01.000Z",
      ended_at: "2026-11-12T11:00:02.000Z",
    },
    {
      type: "tool",
      name: "write_draft",
      label: "提交草稿",
      args_summary: "{}",
      ok: true,
      started_at: "2026-11-12T11:00:02.200Z",
      ended_at: "2026-11-12T11:00:03.500Z",
    },
  ], { durationMs: 9999 });
  assert.equal(segments.filter(s => s.kind === "tool_group").length, 2);
  const first = segments.find(s => s.kind === "tool_group");
  const second = segments.filter(s => s.kind === "tool_group")[1];
  assert.ok(first && first.kind === "tool_group");
  assert.ok(second && second.kind === "tool_group");
  assert.equal(first.group.duration, "0.5s");
  assert.equal(second.group.duration, "2.5s");
});

test("groupLiveRows：完成组用 min(startedAt)→max(endedAt)；缺时间戳不显示用时", () => {
  const timed = groupLiveRows([
    {
      kind: "tool",
      id: "a",
      name: "read_upstream",
      args: {},
      status: "success",
      startedAt: "2026-11-12T11:00:00.000Z",
      endedAt: "2026-11-12T11:00:00.800Z",
    },
    {
      kind: "tool",
      id: "b",
      name: "write_draft",
      args: {},
      status: "success",
      startedAt: "2026-11-12T11:00:01.000Z",
      endedAt: "2026-11-12T11:00:01.400Z",
    },
  ]);
  assert.equal(timed[0]?.kind, "tool_group");
  if (timed[0]?.kind === "tool_group") assert.equal(timed[0].group.duration, "1.4s");

  const singleLive = groupLiveRows([
    {
      kind: "tool",
      id: "solo",
      name: "propose_directions",
      args: {},
      status: "success",
      startedAt: "2026-11-12T11:00:00.000Z",
      endedAt: "2026-11-12T11:00:00.719Z",
    },
  ]);
  if (singleLive[0]?.kind === "tool_group") assert.equal(singleLive[0].group.duration, "0.7s");

  const untimed = groupLiveRows([
    { kind: "tool", id: "a", name: "read_upstream", args: {}, status: "success" },
    { kind: "tool", id: "b", name: "write_draft", args: {}, status: "success" },
  ]);
  if (untimed[0]?.kind === "tool_group") assert.equal(untimed[0].group.duration, undefined);
});

test("appendEvent：tool_execution_end 保留 startedAt，写入 endedAt", async () => {
  const { appendEvent } = await import("../src/features/chat/lib/append-event.js");
  const started = appendEvent([], {
    type: "tool_execution_start",
    stage: "story",
    run_id: "r1",
    toolCallId: "c1",
    toolName: "read_upstream",
    args: {},
  });
  assert.equal(started[0]?.kind, "tool");
  if (started[0]?.kind !== "tool") return;
  assert.ok(started[0].startedAt);
  assert.equal(started[0].endedAt, undefined);

  const ended = appendEvent(started, {
    type: "tool_execution_end",
    stage: "story",
    run_id: "r1",
    toolCallId: "c1",
    toolName: "read_upstream",
    isError: false,
    result: { ok: true },
  });
  assert.equal(ended[0]?.kind, "tool");
  if (ended[0]?.kind !== "tool") return;
  assert.equal(ended[0].startedAt, started[0].startedAt);
  assert.ok(ended[0].endedAt);
  assert.ok(ended[0].status === "success");
});test("ToolStepGroup：折叠时一行中性灰字，自动修正不用警告色，真实失败才用 destructive", async () => {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { createElement } = await import("react");
  const { ToolStepGroup } = await import("../src/features/chat/components/ToolStepGroup.js");

  const correctedGroup = {
    id: "g1",
    title: "已完成 3 步 · 提交单场剧本 ×2、汇总草稿 · 其中 1 步被拒绝，已自动修正",
    status: "warning" as const,
    rejectedCount: 1,
    steps: [
      { id: "1", name: "write_scene", displayName: "提交单场剧本", status: "error" as const },
      { id: "2", name: "write_scene", displayName: "提交单场剧本", status: "success" as const },
      { id: "3", name: "finalize_draft", displayName: "汇总草稿", status: "success" as const },
    ],
  };
  const html = renderToStaticMarkup(createElement(ToolStepGroup, { group: correctedGroup, duration: "1.4s" }));
  assert.ok(html.includes("处理了 3 步"));
  assert.ok(html.includes("1.4s"));
  assert.ok(!html.includes("bg-warning-subtle"));
  assert.ok(!html.includes("text-warning-text"));
  assert.ok(!html.includes("destructive"));

  const diagnosisCorrected = {
    id: "g-diag",
    title: "已完成 3 步 · 读取被评版本、提交诊断（仅参考） ×2 · 其中 1 步被拒绝，已自动修正",
    status: "warning" as const,
    rejectedCount: 1,
    selfCorrection: { reason: "I01 原文不符", attempts: 2 },
    steps: [
      { id: "d1", name: "read_version", displayName: "读取被评版本", status: "success" as const },
      {
        id: "d2",
        name: "submit_diagnosis",
        displayName: "提交诊断（仅参考）",
        status: "error" as const,
        error: "I01 原文不符：quote 必须是 S02 位置文本的原文子串（仅规范化空白）",
      },
      {
        id: "d3",
        name: "submit_diagnosis",
        displayName: "提交诊断（仅参考）",
        status: "success" as const,
        isSelfCorrectionRetry: true,
      },
    ],
  };
  const diagHtml = renderToStaticMarkup(createElement(ToolStepGroup, { group: diagnosisCorrected, defaultOpen: true }));
  assert.ok(diagHtml.includes("处理了 3 步") || diagHtml.includes("text-muted-foreground"));
  assert.ok(!diagHtml.includes("border-destructive"));
  assert.ok(!diagHtml.includes("text-destructive"));
  assert.ok(diagHtml.includes("原文不符"));

  const errorGroup = {
    id: "g2",
    title: "执行出错 · 共 2 步",
    status: "error" as const,
    rejectedCount: 1,
    steps: [
      { id: "1", name: "write_scene", displayName: "提交单场剧本", status: "error" as const },
      { id: "2", name: "finalize_draft", displayName: "汇总草稿", status: "error" as const },
    ],
  };
  const errorHtml = renderToStaticMarkup(createElement(ToolStepGroup, { group: errorGroup }));
  assert.ok(errorHtml.includes("destructive"));
});
