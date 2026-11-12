import assert from "node:assert/strict";
import { test } from "node:test";
import React, { cloneElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RunSummaryCard } from "../src/features/artifacts/components/RunSummaryCard.js";
import { initialWorkflow } from "../../src/workflow/index.js";
import type { ProjectDetail } from "../../src/server/protocol.js";

const project: ProjectDetail = {
  format_version: 2, id: "p", title: "测试", stages: initialWorkflow(),
  updated_at: "2026-11-05T00:00:00Z", running: null,
  run_blocked_reasons: { story: null, script: null, bible: null, board: null },
  last_run: {
    id: "run", stage: "story", started_at: "2026-11-05T00:00:00Z", abort_requested: false,
    stop_reason: "model_error", errors: ["请求失败"], duration_ms: 1234,
    usage: { input: 20, output: 10, totalTokens: 30, cacheRead: 0, cacheWrite: 0,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
  },
};
const props = { project, stage: "story" as const, running: null, implemented: true, rows: [] };

test("运行摘要默认仅一行状态，展开后可读时间、用量与错误入口", () => {
  const card = RunSummaryCard(props);
  assert.ok(card);
  const collapsed = renderToStaticMarkup(card);
  assert.match(collapsed, /最近运行/);
  assert.match(collapsed, /模型请求失败/);
  assert.match(collapsed, /aria-expanded="false"/);
  assert.doesNotMatch(collapsed, /运行开始|本阶段耗时|查看过程错误|技术详情/);
  const expanded = renderToStaticMarkup(cloneElement(card, { defaultOpen: true }));
  assert.match(expanded, /aria-expanded="true"/);
  for (const value of ["运行开始", "1.2 秒", "用量约 30 个 token", "查看过程错误（1）", "技术详情"]) {
    assert.ok(expanded.includes(value), value);
  }
  assert.doesNotMatch(expanded, /词元/);
});

test("当前运行保留可见状态，无运行或已采用时不增加入口", () => {
  const running = { id: "r", stage: "story" as const, started_at: "2026-11-05T00:00:00Z", abort_requested: false };
  const html = renderToStaticMarkup(<RunSummaryCard {...props} running={running} />);
  assert.match(html, /当前运行/);
  assert.match(html, /运行中/);
  assert.equal(RunSummaryCard({ ...props, project: null }), null);
  const adopted = { ...project, stages: { ...project.stages, story: { ...project.stages.story, status: "adopted" as const } } };
  assert.equal(RunSummaryCard({ ...props, project: adopted }), null);
});

test("抽屉场景下允许展示已采用版本的最近运行摘要", () => {
  const adopted = { ...project, stages: { ...project.stages, story: { ...project.stages.story, status: "adopted" as const } } };
  const html = renderToStaticMarkup(<RunSummaryCard {...props} project={adopted} allowAdopted={true} />);
  assert.match(html, /最近运行/);
  assert.match(html, /模型请求失败/);
});
