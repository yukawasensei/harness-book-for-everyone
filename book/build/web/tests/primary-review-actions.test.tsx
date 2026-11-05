import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ArtifactTabHeader } from "../src/features/artifacts/components/ArtifactTabHeader.js";
import { MoreActionsMenu } from "../src/features/artifacts/components/MoreActionsMenu.js";
import { ReviewActions } from "../src/features/artifacts/components/ReviewActions.js";
import type { ReviewFlow } from "../src/features/artifacts/hooks/use-review-flow.js";
import { initialWorkflow } from "../../src/workflow/index.js";

const here = dirname(fileURLToPath(import.meta.url));
const headerSrc = readFileSync(
  join(here, "../src/features/artifacts/components/ArtifactTabHeader.tsx"),
  "utf8",
);

function flow(partial: Partial<ReviewFlow> = {}): ReviewFlow {
  return {
    open: null,
    setOpen() {},
    note: "",
    setNote() {},
    exampleNote: "",
    editedDemoNotice: null,
    review: null,
    status: "pending",
    current: false,
    adoptLabel: "采用并开始写剧本",
    reason: null,
    adoptReason: null,
    discardReason: null,
    changesReason: null,
    handleSubmit: async () => {},
    requestAdopt() {},
    ...partial,
  } as ReviewFlow;
}

const more = {
  runReason: null as string | null,
  reassembleReason: null as string | null,
  onOpenRating() {},
  onRun() {},
  onConfirmValid() {},
  onReassemble() {},
  onExport() {},
};

function renderHeader(status: "pending" | "adopted") {
  const state = initialWorkflow().story;
  state.versions = [1];
  state.status = status === "adopted" ? "adopted" : "pending_review";
  state.adopted_version = status === "adopted" ? 1 : null;
  state.reviews = { 1: { status } };
  return renderToStaticMarkup(
    <ArtifactTabHeader
      stage="story"
      versions={[1]}
      version={1}
      state={state}
      view="preview"
      onViewChange={() => {}}
      onVersionChange={() => {}}
      canExpand
      onExpand={() => {}}
      flow={flow({
        status,
        current: status === "adopted",
        adoptReason: status === "adopted" ? "当前版本已采用，无需重复确认。" : null,
      })}
      more={more}
    />,
  );
}

test("待审阅版本直接显示采用与要求修改，不依赖宽度", () => {
  const html = renderHeader("pending");
  assert.ok(html.includes("采用并开始写剧本"));
  assert.ok(html.includes("要求修改"));
  assert.match(headerSrc, /pendingReview[\s\S]*ReviewActions/);
  assert.doesNotMatch(headerSrc, /!narrow &&[\s\S]*ReviewActions/);
  assert.doesNotMatch(headerSrc, /onAdopt:\s*flow\.requestAdopt/);
  assert.doesNotMatch(headerSrc, /onRequestChanges:/);
});

test("已采用版本不显示采用与要求修改主按钮", () => {
  const html = renderHeader("adopted");
  assert.ok(!html.includes("采用并开始写剧本"));
  const actions = renderToStaticMarkup(
    <ReviewActions flow={flow({ status: "adopted", current: true })} showDiscard={false} />,
  );
  assert.ok(actions.includes("采用并开始写剧本"), "ReviewPanel 路径仍可渲染按钮");
});

test("窄屏时放大与源文件/对比进更多，主操作不进菜单", () => {
  assert.match(headerSrc, /narrow[\s\S]*views=\{/);
  assert.match(headerSrc, /!narrow[\s\S]*放大|放大[\s\S]*!narrow/);
  const menu = renderToStaticMarkup(
    <MoreActionsMenu
      hasVersion
      stage="story"
      runReason={null}
      reassembleReason={null}
      onOpenRating={() => {}}
      onRun={() => {}}
      onConfirmValid={() => {}}
      onReassemble={() => {}}
      onExport={() => {}}
      review={{ onDiscard: () => {} }}
      views={{
        view: "preview",
        onViewChange: () => {},
        canExpand: true,
        onExpand: () => {},
      }}
    />,
  );
  assert.ok(menu.includes("更多"));
  assert.ok(!menu.includes("采用并开始写剧本"));
  assert.ok(!menu.includes("要求修改"));
});
