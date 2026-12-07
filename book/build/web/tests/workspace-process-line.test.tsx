import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { WorkspaceEvent } from "../../src/server/protocol.js";
import {
  ProcessLine,
  ProcessStepList,
  aggregateTimeline,
  formatFileAction,
  formatRunDuration,
  getScopeDisplayLabel,
  getStopReasonLabel,
  getToolDisplayLabel,
  resolveProcessOpenState,
  shouldRenderProcessLine,
} from "../src/features/chat/index.js";

const t = (sec: number) => new Date(Date.UTC(2026, 11, 6, 10, 0, sec)).toISOString();

test("简报校验卡片用中文说明格式错误，建议保留字段名", () => {
  const errors = [
    { field: "/duration", message: "schema is false", hint: "请检查/duration并重新校验。" },
    { field: "/", message: "must not have additional properties", hint: "请检查/并重新校验。" },
    { field: "/", message: "must have required properties sources", hint: "请检查/并重新校验。" },
    { field: "/genre", message: "must be string", hint: "请检查/genre并重新校验。" },
    { field: "brief", message: "项目简报字段 genre 的值与来源必须一一对应", hint: "请检查brief并重新校验。" },
  ];
  const html = renderToStaticMarkup(
    <ProcessStepList
      steps={[]}
      fileChanges={[]}
      validations={[{
        scope: "brief",
        check: { status: "error", issues: errors.map(issue => ({ path: "brief.md", severity: "error", ...issue })) },
      }]}
      errors={[]}
    />,
  );

  assert.match(html, /简报校验/);
  assert.match(html, /不允许额外字段 duration/);
  assert.match(html, /不允许额外字段<\/span>/);
  assert.match(html, /缺少字段 sources/);
  assert.match(html, /genre 必须是文字/);
  assert.match(html, /genre 的值与来源必须一一对应/);
  assert.match(html, /请检查字段 duration 后重新校验/);
  assert.match(html, /请检查字段 genre 后重新校验/);
  assert.match(html, /请按简报格式修改 YAML 字段后重新校验/);
  assert.doesNotMatch(html, /schema is false|must not have|must have required|must be string|请检查\/|\/(?:duration|genre)/);
});

test("剧本校验卡片保留出错行与改法原文", () => {
  const message = "第 7 行「**沈默**（来源场）：……」 角色名后不能接括号说明。改为「**沈默**：（来源场）……」。";
  const hint = "请按报错中的行号修改正文。";
  const html = renderToStaticMarkup(
    <ProcessStepList
      steps={[]}
      fileChanges={[]}
      validations={[{
        scope: "script",
        check: { status: "error", issues: [{ path: "script/S01.md", severity: "error", field: "lines", line: 7, message, hint }] },
      }]}
      errors={[]}
    />,
  );

  assert.ok(html.includes(message));
  assert.ok(html.includes(hint));
  assert.match(html, /script\/S01\.md:7/);
});

test("过程行聚合：工具步骤按 step_id 更新，文件改动与校验回填，流式文本由最终消息替换", () => {
  const events: WorkspaceEvent[] = [
    { seq: 1, at: t(0), type: "message", run_id: null, data: { id: "u1", role: "user", text: "写一个修表匠故事", skill_id: "story" } },
    { seq: 2, at: t(1), type: "run_started", run_id: "r1", data: { message_id: "a1", model: "deepseek-chat" } },
    { seq: 3, at: t(2), type: "tool", run_id: "r1", data: { step_id: "s1", tool: "write_file", title: "write_file story.md", status: "running" } },
    { seq: 4, at: t(4), type: "file_changed", run_id: "r1", data: { path: "story.md", before_hash: null, after_hash: "h1", actor: "agent", change_id: "c1", step_id: "s1" } },
    { seq: 5, at: t(5), type: "validation", run_id: "r1", data: { scope: "story", step_id: "s1", change_id: "c1", check: { status: "warning", issues: [{ severity: "warning", path: "story.md", line: 12, message: "缺少基调", hint: "补写基调段落" }] } } },
    { seq: 6, at: t(6), type: "tool", run_id: "r1", data: { step_id: "s1", tool: "write_file", title: "write_file story.md", status: "succeeded", duration_ms: 420 } },
    { seq: 7, at: t(7), type: "assistant_delta", run_id: "r1", data: { message_id: "a1", delta: "正在" } },
    { seq: 8, at: t(8), type: "assistant_delta", run_id: "r1", data: { message_id: "a1", delta: "构思" } },
    { seq: 9, at: t(9), type: "message", run_id: "r1", data: { id: "a1", role: "assistant", text: "已完成 `story.md` 初稿。" } },
    { seq: 10, at: t(10), type: "run_finished", run_id: "r1", data: { stop_reason: "stop", duration_ms: 151_000, turns: 2 } },
    { seq: 11, at: t(12), type: "file_changed", run_id: null, data: { path: "brief.md", before_hash: "b0", after_hash: "b1", actor: "user", change_id: "c2" } },
  ];

  const { entries, pendingCard } = aggregateTimeline(events);
  assert.equal(pendingCard, null);
  assert.equal(entries.length, 3);
  assert.equal(entries[0].kind, "user_message");

  const run = entries[1];
  assert.equal(run.kind, "process_run");
  if (run.kind !== "process_run") return;
  assert.equal(run.status, "finished");
  assert.equal(run.durationMs, 151_000);
  assert.equal(run.steps.length, 1);
  assert.equal(run.steps[0].status, "succeeded");
  assert.equal(run.steps[0].validations.length, 1);
  assert.equal(run.fileChanges.length, 1);
  assert.equal(run.fileChanges[0].path, "story.md");

  const assistant = entries[2];
  assert.equal(assistant.kind, "assistant_message");
  if (assistant.kind !== "assistant_message") return;
  assert.equal(assistant.text, "已完成 `story.md` 初稿。");
  assert.equal(assistant.streaming, false);
});

test("中文界面叫法映射与耗时格式化", () => {
  assert.equal(getToolDisplayLabel("write_file"), "写入文件");
  assert.equal(getToolDisplayLabel("assemble_board"), "拼装分镜");
  assert.equal(getScopeDisplayLabel("bible"), "设定集");
  assert.equal(getStopReasonLabel("awaiting_review"), "等待审阅");
  assert.equal(formatRunDuration(151_000), "2m31s");
  assert.equal(formatRunDuration(5_000), "5s");
  assert.equal(formatFileAction(null, "abc"), "新建");
  assert.equal(formatFileAction("abc", null), "删除");
  assert.equal(formatFileAction("a", "b"), "修改");
});

test("过程行阅读锁与折叠渲染：运行中展开，阅读锁期间不自动收起", () => {
  assert.equal(resolveProcessOpenState({ preference: undefined, active: true, settledOpen: false }), true);
  assert.equal(resolveProcessOpenState({ preference: undefined, active: false, settledOpen: true }), true);
  assert.equal(resolveProcessOpenState({ preference: undefined, active: false, settledOpen: false }), false);
  assert.equal(resolveProcessOpenState({ preference: false, active: true, settledOpen: true }), false);
  assert.equal(resolveProcessOpenState({ preference: undefined, active: true, settledOpen: true, waitingForInput: true }), false);

  const runningHtml = renderToStaticMarkup(
    <ProcessLine
      run={{
        kind: "process_run",
        id: "run:r2",
        runId: "r2",
        at: new Date().toISOString(),
        status: "running",
        steps: [{ stepId: "s1", tool: "read_file", title: "read_file", status: "running", validations: [] }],
        fileChanges: [{ changeId: "c1", path: "story.md", beforeHash: null, afterHash: "h1", actor: "agent", validations: [] }],
        validations: [],
        errors: [],
      }}
    />,
  );
  assert.match(runningHtml, /已运行/);
  assert.match(runningHtml, /读取文件/);
  assert.match(runningHtml, /查看对比/);
  assert.match(runningHtml, /story\.md/);

  const finishedHtml = renderToStaticMarkup(
    <ProcessLine
      run={{
        kind: "process_run",
        id: "run:r3",
        runId: "r3",
        at: t(0),
        status: "finished",
        durationMs: 151_000,
        steps: [{ stepId: "s1", tool: "write_file", title: "write_file", status: "succeeded", validations: [] }],
        fileChanges: [],
        validations: [],
        errors: [],
      }}
    />,
  );
  assert.match(finishedHtml, /已运行 2m31s/);
  assert.match(finishedHtml, /1 步/);
});

test("纯文字回复（无工具调用）的过程行即使有 projectId 也不渲染", () => {
  const pureTextEvents: WorkspaceEvent[] = [
    { seq: 1, at: t(0), type: "message", run_id: null, data: { id: "u1", role: "user", text: "请查看这个文件" } },
    { seq: 2, at: t(1), type: "run_started", run_id: "r4", data: { message_id: "a4", model: "deepseek-chat" } },
    { seq: 3, at: t(2), type: "message", run_id: "r4", data: { id: "a4", role: "assistant", text: "这是纯文字回复。" } },
    { seq: 4, at: t(3), type: "run_finished", run_id: "r4", data: { stop_reason: "stop", duration_ms: 320, turns: 1 } },
  ];
  const { entries } = aggregateTimeline(pureTextEvents);
  const run = entries.find(entry => entry.kind === "process_run");
  assert.ok(run && run.kind === "process_run");
  assert.equal(shouldRenderProcessLine(run), false);
  assert.equal(renderToStaticMarkup(<ProcessLine run={run} projectId="p1" />), "");

  assert.equal(
    shouldRenderProcessLine({
      kind: "process_run",
      id: "run:r5",
      runId: "r5",
      at: t(0),
      status: "running",
      steps: [],
      fileChanges: [],
      validations: [],
      errors: [],
    }),
    true,
  );
  assert.equal(
    shouldRenderProcessLine({
      ...run,
      steps: [{ stepId: "s1", tool: "read_file", title: "read_file", status: "succeeded", validations: [] }],
    }),
    true,
  );
});
