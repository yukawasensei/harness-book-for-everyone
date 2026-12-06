import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isTreeOverlayMode,
  resolveTreeOpenOnLayoutChange,
  WORK_PANEL_INLINE_TREE_MIN_WIDTH,
} from "@/features/workbench/lib/tree-layout";

test("工作面板文件树按实际宽度与标签状态切换并排/浮层，进入浮层默认收起", () => {
  assert.equal(WORK_PANEL_INLINE_TREE_MIN_WIDTH, 720);

  // 未打开任何文件标签时保持内嵌，不遮挡空态
  assert.equal(isTreeOverlayMode(548, false), false);
  assert.equal(isTreeOverlayMode(800, false), false);

  // 有打开文件标签且宽度小于 720px 时切换为浮层；>= 720px 时保持并排
  assert.equal(isTreeOverlayMode(548, true), true);
  assert.equal(isTreeOverlayMode(719, true), true);
  assert.equal(isTreeOverlayMode(720, true), false);
  assert.equal(isTreeOverlayMode(900, true), false);

  // 从并排进入浮层时默认收起；浮层内手动展开后保持状态
  assert.equal(resolveTreeOpenOnLayoutChange(true, false, true), false);
  assert.equal(resolveTreeOpenOnLayoutChange(true, true, true), true);
  assert.equal(resolveTreeOpenOnLayoutChange(false, true, false), false);
});
