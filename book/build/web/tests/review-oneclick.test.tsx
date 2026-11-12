import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  ReviewPanel,
  submitRequestChangesAndRevise,
} from "../src/features/artifacts/components/ReviewPanel.js";
import {
  REQUEST_CHANGES_HINT,
  reviewDisableReasons,
  switchAdoptDescription,
} from "../src/features/artifacts/lib/review-copy.js";
import { initialWorkflow } from "../../src/workflow/index.js";

const here = dirname(fileURLToPath(import.meta.url));

test("按意见修改一键：先提交意见再启动生成；空意见不触发", async () => {
  const emptyCalls: string[] = [];
  assert.equal(await submitRequestChangesAndRevise("  ", async () => {
    emptyCalls.push("review");
    return true;
  }, () => { emptyCalls.push("revise"); }), false);
  assert.equal(emptyCalls.length, 0);

  const calls: string[] = [];
  assert.equal(await submitRequestChangesAndRevise("加一场夜戏", async (op, note) => {
    calls.push(`${op}:${note}`);
    return true;
  }, () => { calls.push("revise"); }), true);
  assert.deepEqual(calls, ["request-changes:加一场夜戏", "revise"]);
});

test("按意见修改一键：意见接口失败则不启动生成", async () => {
  const calls: string[] = [];
  assert.equal(await submitRequestChangesAndRevise("改结局", async () => {
    calls.push("review");
    return false;
  }, () => { calls.push("revise"); }), false);
  assert.deepEqual(calls, ["review"]);
});

test("要求修改文案：下方输入框、空意见与配额提示", () => {
  assert.ok(REQUEST_CHANGES_HINT.includes("下方输入框"));
  assert.ok(!REQUEST_CHANGES_HINT.includes("左侧对话框"));
  assert.equal(reviewDisableReasons.emptyNote, "请先填写具体的修改意见。");
  assert.equal(reviewDisableReasons.quota, "今日生成次数已用完，暂时无法发起按意见修改。");
  const dialog = readFileSync(join(here, "../src/features/artifacts/components/ReviewDialog.tsx"), "utf8");
  assert.ok(!dialog.includes('open === "changes"'));
  assert.ok(!dialog.includes("Textarea"));
});

test("分镜板切换采用确认不提下游，其余工序保留待更新提示", () => {
  assert.equal(switchAdoptDescription(1, 2, "board"), "将采用版本从 v1 切换为 v2。");
  assert.ok(!switchAdoptDescription(1, 2, "board").includes("下游"));
  assert.ok(switchAdoptDescription(1, 2, "bible").includes("下游将被标记待更新"));
  assert.ok(switchAdoptDescription(1, 2, "script").includes("下游将被标记待更新"));
  assert.ok(switchAdoptDescription(1, 2, "story").includes("下游将被标记待更新"));
  const dialog = readFileSync(join(here, "../src/features/artifacts/components/ReviewDialog.tsx"), "utf8");
  assert.ok(dialog.includes("switchAdoptDescription"));
  assert.ok(!dialog.includes("下游将被标记待更新。`"));
});

test("已要求修改时不再出现二次「按意见修改」入口，历史说明保留且没有要求修改按钮", () => {
  const state = initialWorkflow().story;
  state.versions = [1];
  state.reviews = { 1: { status: "changes_requested", at: new Date(2026, 10, 3, 0, 47).toISOString(), note: "加夜戏" } };
  state.status = "pending_review";
  const html = renderToStaticMarkup(
    <ReviewPanel
      stage="story" state={state} version={1} loaded busy={false} demo={false}
      runReason={null} error="" onReview={async () => true} onRevise={() => {}}
    />,
  );
  assert.doesNotMatch(html, /<button[^>]*>要求修改<\/button>/);
  assert.ok(html.includes("审阅意见"));
  assert.ok(html.includes("加夜戏"));
  assert.equal((html.match(/按意见修改/g) ?? []).length, 0);
});
