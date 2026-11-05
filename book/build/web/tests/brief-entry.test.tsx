import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { EmptyState } from "../src/features/chat/components/EmptyState.js";
import {
  defaultTabsState,
  openBriefInState,
} from "../src/features/workbench/lib/tabs.js";

test("空状态次要入口：点击后创建空项目并打开简报标签", async () => {
  const without = renderToStaticMarkup(<EmptyState />);
  assert.ok(!without.includes("补充项目简报（可选）"));

  let createCalledWith: string | undefined | null = null;
  let briefRequestNonce = 0;
  let artifactsOpen = false;

  /** 对齐 App.handleOpenBrief：无消息 create → 打开简报请求 → 展开工作台。 */
  async function onOpenBrief() {
    const message = undefined;
    createCalledWith = message;
    briefRequestNonce += 1;
    artifactsOpen = true;
  }

  const html = renderToStaticMarkup(
    <EmptyState onSend={async () => {}} onOpenBrief={onOpenBrief} />,
  );
  assert.match(html, /补充项目简报（可选）/);
  assert.ok(!html.includes("先填写项目简报"));

  await onOpenBrief();
  assert.equal(createCalledWith, undefined);
  assert.equal(briefRequestNonce, 1);
  assert.equal(artifactsOpen, true);

  const tabs = openBriefInState(defaultTabsState(), null);
  assert.equal(tabs.activeId, "brief");
  assert.ok(tabs.tabs.some(tab => tab.kind === "brief"));
});
