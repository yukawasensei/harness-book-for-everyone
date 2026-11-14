import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TooltipProvider } from "../src/components/ui/tooltip.js";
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
    submitting: false,
    review: null,
    status: "pending",
    current: false,
    adoptLabel: "采用并开始写剧本",
    reason: null,
    adoptReason: null,
    discardReason: null,
    handleSubmit: async () => {},
    requestAdopt() {},
    ...partial,
  };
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
    <TooltipProvider><ArtifactTabHeader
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
    /></TooltipProvider>,
  );
}

test("头部只留版本状态与带文字操作组，不含决定按钮或修改入口", () => {
  for (const status of ["pending", "adopted"] as const) {
    const html = renderHeader(status);
    assert.doesNotMatch(html, /采用并开始|要求修改/);
    for (const textLabel of [">预览<", ">源文件<", ">对比<", ">放大<", ">更多<"]) {
      assert.ok(html.includes(textLabel), `应显示文字操作 ${textLabel}`);
    }
    for (const label of ["预览", "源文件", "放大预览", "更多操作"]) assert.match(html, new RegExp(`aria-label="${label}"`));
    assert.match(html, /<button[^>]*data-state="active"[^>]*data-slot="tabs-trigger"[^>]*aria-label="预览"/);
    assert.match(html, /v1/);
    assert.match(html, status === "pending" ? /待审阅/ : /已采用/);
  }
  assert.doesNotMatch(headerSrc, /ResizeObserver|ReviewActions|views=|标签内容头/);
});

test("采用动作只有一个按钮，已采用及非候选状态无按钮", () => {
  const html = renderToStaticMarkup(<ReviewActions flow={flow({ adoptLabel: SWITCH_ADOPT_LABEL })} showDiscard={false} />);
  assert.match(html, /改用这一版/);
  assert.doesNotMatch(html, /要求修改/);
  for (const status of ["adopted", "discarded", "changes_requested"] as const) {
    assert.equal(renderToStaticMarkup(<ReviewActions flow={flow({ status })} showDiscard={false} />), "");
  }
  assert.equal(primaryAdoptLabel("bible", true, 2), SWITCH_ADOPT_LABEL);
  assert.equal(primaryAdoptLabel("story", false, 2), "采用 v2，开始写剧本");
  assert.equal(primaryAdoptLabel("board", false, 2), "采用 v2");
  assert.ok(adoptActionLabels.story);
});

test("对比在无来源时禁用，源文件始终可用", () => {
  assert.match(renderHeader("pending"), /<button[^>]*disabled=""[^>]*aria-label="对比"/);
  assert.doesNotMatch(renderHeader("pending", [1, 2], true), /<button[^>]*disabled=""[^>]*aria-label="对比"/);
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

test("菜单保留业务动作、运行与检查回调，不再包含查看分组", () => {
  let opened = 0;
  const onOpenRunChecks = () => { opened++; };
  const onExport = () => {};
  const menu = MoreActionsMenu({ ...more, hasVersion: true, stage: "board", isStale: true, onExport,
    onOpenRunChecks, review: { onDiscard() {} } });
  const nodes = elements(menu);
  const labels = nodes.map(node => text(node.props.children as React.ReactNode));
  for (const label of ["运行与检查", "丢弃此版本", "导出分镜板", "产物评分", "返工运行", "确认仍然有效", "重新拼装"]) assert.ok(labels.includes(label), label);
  for (const label of ["查看", "预览", "源文件", "对比", "放大"]) assert.ok(!labels.includes(label), label);
  const item = nodes.find(node => text(node.props.children as React.ReactNode) === "运行与检查" && node.props.onClick === onOpenRunChecks);
  assert.ok(item);
  (item.props.onClick as () => void)();
  assert.equal(opened, 1);
  assert.ok(nodes.some(node => text(node.props.children as React.ReactNode) === "导出分镜板" && node.props.onClick === onExport));
});

test("M2：MoreActionsMenu 非 stale 时也提供继续写当前阶段入口，ArtifactPanel 空态提供继续入口", async () => {
  const { readFileSync } = await import("node:fs");
  const menu = MoreActionsMenu({ ...more, hasVersion: false, stage: "bible", isStale: false });
  const nodes = elements(menu);
  const labels = nodes.map(node => text(node.props.children as React.ReactNode));
  assert.ok(labels.includes("继续写设定集"));

  const panelSrc = readFileSync(new URL("../src/features/artifacts/components/ArtifactPanel.tsx", import.meta.url), "utf8");
  assert.match(panelSrc, /requestRun\(\)/);
  assert.match(panelSrc, />\s*继续\s*</);
});
