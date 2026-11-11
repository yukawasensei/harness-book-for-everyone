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
import {
  SWITCH_ADOPT_LABEL,
  adoptActionLabels,
  primaryAdoptLabel,
} from "../src/features/artifacts/lib/review-copy.js";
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

function renderHeader(status: "pending" | "adopted", versions = [1], canCompare = false) {
  const state = initialWorkflow().story;
  state.versions = [1];
  state.status = status === "adopted" ? "adopted" : "pending_review";
  state.adopted_version = status === "adopted" ? 1 : null;
  state.reviews = { 1: { status } };
  return renderToStaticMarkup(
    <ArtifactTabHeader
      stage="story"
      versions={versions}
      canCompare={canCompare}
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
  assert.match(headerSrc, /showReviewActions[\s\S]*ReviewActions/);
  assert.doesNotMatch(headerSrc, /!narrow &&[\s\S]*ReviewActions/);
  assert.doesNotMatch(headerSrc, /onAdopt:\s*flow\.requestAdopt/);
  assert.doesNotMatch(headerSrc, /onRequestChanges:/);
});

test("已有采用版本时主按钮改为「改用这一版」，首次仍写采用并开始", () => {
  assert.equal(primaryAdoptLabel("bible", false), adoptActionLabels.bible);
  assert.equal(primaryAdoptLabel("bible", true), SWITCH_ADOPT_LABEL);
  assert.equal(primaryAdoptLabel("board", false), adoptActionLabels.board);
  assert.equal(primaryAdoptLabel("board", true), SWITCH_ADOPT_LABEL);
  const switchHtml = renderToStaticMarkup(
    <ReviewActions flow={flow({ status: "pending", current: false, adoptLabel: SWITCH_ADOPT_LABEL })} showDiscard={false} />,
  );
  assert.ok(switchHtml.includes(SWITCH_ADOPT_LABEL));
  assert.ok(!switchHtml.includes("采用并开始"));
  const firstHtml = renderToStaticMarkup(
    <ReviewActions
      flow={flow({ status: "pending", current: false, adoptLabel: adoptActionLabels.bible })}
      showDiscard={false}
    />,
  );
  assert.ok(firstHtml.includes(adoptActionLabels.bible));
});

test("已采用版本只显示要求修改，不显示采用", () => {
  const html = renderHeader("adopted");
  assert.ok(!html.includes("采用并开始写剧本"));
  assert.ok(html.includes("要求修改"));
  const actions = renderToStaticMarkup(
    <ReviewActions
      flow={flow({ status: "adopted", current: true, adoptReason: "当前版本已采用，无需重复确认。" })}
      showDiscard={false}
    />,
  );
  assert.ok(!actions.includes("采用并开始写剧本"));
  assert.ok(actions.includes("要求修改"));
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
        canCompare: true,
        onExpand: () => {},
      }}
    />,
  );
  assert.ok(menu.includes("更多"));
  assert.ok(!menu.includes("采用并开始写剧本"));
  assert.ok(!menu.includes("要求修改"));
});


test("有可用来源才显示对比，源文件与审阅入口保留", () => {
  for (const versions of [[], [1], [1, 2]]) {
    const html = renderHeader("pending", versions, false);
    assert.doesNotMatch(html, />对比</);
    assert.match(html, />源文件</);
    assert.match(html, /采用并开始写剧本/);
  }
  assert.match(renderHeader("pending", [1, 2], true), />对比</);
});

// 菜单内容经 Portal 懒挂载；检查真实返回子树里的入口及回调。
function elements(node: React.ReactNode): React.ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!React.isValidElement<Record<string, unknown>>(node)) return [];
  return [node, ...elements(node.props.children as React.ReactNode)];
}
function text(node: React.ReactNode): string {
  if (Array.isArray(node)) return node.map(text).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) return text(node.props.children);
  return typeof node === "string" ? node : "";
}

test("窄屏菜单隐藏空对比入口，分镜导出名称统一且保留回调", () => {
  const onExport = () => {};
  for (const canCompare of [false, true]) {
    const menu = MoreActionsMenu({
      ...more, hasVersion: true, stage: "board", onExport,
      views: { view: "preview", canExpand: true, canCompare, onExpand() {}, onViewChange() {} },
    });
    const nodes = elements(menu);
    const labels = nodes.map(node => text(node.props.children as React.ReactNode));
    assert.equal(labels.includes("对比"), canCompare);
    assert.ok(labels.includes("源文件"));
    assert.ok(!labels.includes("导出 Markdown"));
    assert.ok(nodes.some(node => text(node.props.children as React.ReactNode) === "导出分镜板" && node.props.onClick === onExport));
  }
});
