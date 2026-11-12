import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  hasReviewPanelCopy,
  ReviewPanel,
} from "../src/features/artifacts/components/ReviewPanel.js";
import { initialWorkflow } from "../../src/workflow/index.js";

test("无说明且关闭操作区时不渲染版本条", () => {
  assert.equal(hasReviewPanelCopy({
    stage: "story",
    version: 1,
    showActions: false,
  }), false);

  const html = renderToStaticMarkup(
    <ReviewPanel
      stage="story"
      version={1}
      loaded
      busy={false}
      demo={false}
      runReason={null}
      error=""
      showActions={false}
      onReview={async () => true}
      onRevise={() => {}}
    />,
  );
  assert.equal(html, "");
  assert.ok(!html.includes("版本审阅"));
  assert.ok(!html.includes("待审阅"));
});

test("有改稿摘要时渲染版本审阅区", () => {
  const revision = {
    revise_from: 1,
    resubmitted: ["S02"],
    reused: ["S01", "S03"],
    removed: [] as string[],
  };
  assert.equal(hasReviewPanelCopy({
    stage: "script",
    version: 2,
    revision,
    showActions: false,
  }), true);

  const html = renderToStaticMarkup(
    <ReviewPanel
      stage="script"
      version={2}
      revision={revision}
      loaded
      busy={false}
      demo={false}
      runReason={null}
      error=""
      showActions={false}
      onReview={async () => true}
      onRevise={() => {}}
    />,
  );
  assert.match(html, /aria-label="版本审阅"/);
  assert.match(html, /重交 S02/);
  assert.match(html, /沿用 S01、S03/);
});

test("有审阅意见时仍渲染；仅工具条重复的状态不足以显示", () => {
  const state = initialWorkflow().story;
  state.versions = [1];
  state.reviews = { 1: { status: "changes_requested", at: new Date(2026, 10, 3).toISOString(), note: "把孩子换成老站长" } };
  state.status = "pending_review";

  const withNote = renderToStaticMarkup(
    <ReviewPanel
      stage="story"
      state={state}
      version={1}
      loaded
      busy={false}
      demo={false}
      runReason={null}
      error=""
      showActions={false}
      onReview={async () => true}
      onRevise={() => {}}
    />,
  );
  assert.match(withNote, /把孩子换成老站长/);
  assert.match(withNote, /审阅意见/);
});

test("说明区不渲染时仍挂着审阅弹窗：工具条「要求修改」要能打开它", async () => {
  // Radix 弹窗走 portal，服务端渲染拿不到，这里用源码约束防止回归（U3-01）。
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../src/features/artifacts/components/ReviewPanel.tsx", import.meta.url), "utf8");
  const guard = src.slice(src.indexOf("if (!hasReviewPanelCopy("));
  assert.match(guard.slice(0, guard.indexOf("}\n")+200), /return dialog;/);
  assert.ok(src.indexOf("const dialog =") < src.indexOf("if (!hasReviewPanelCopy("));
});
