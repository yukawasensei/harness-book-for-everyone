import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canExpandTreeInline,
  planArtifactTreeExpand,
  TREE_EXPANDED_PX,
  WORKBENCH_CONTENT_MIN_PX,
} from "../src/features/workbench/lib/tree-expand-plan.js";

test("正文够宽时允许就地展开文件树", () => {
  // 1440 默认：内容约 798、树收起 40 → 展开到 180 后正文仍 > 460
  assert.equal(canExpandTreeInline(798, 40), true);
  assert.equal(planArtifactTreeExpand({
    contentWidthPx: 798,
    treeWidthPx: 40,
    sessionsCollapsed: false,
  }), "inline");
});

test("1024 手动展开项目栏后不能就地展开，应先收起项目栏", () => {
  // 验收实测：内容 521、树 40；展开后正文会落到 381 < 460
  assert.equal(canExpandTreeInline(521, 40), false);
  assert.equal(521 - (TREE_EXPANDED_PX - 40) < WORKBENCH_CONTENT_MIN_PX, true);
  assert.equal(planArtifactTreeExpand({
    contentWidthPx: 521,
    treeWidthPx: 40,
    sessionsCollapsed: false,
  }), "collapse-sessions");
});

test("项目栏已收起仍不够时改用抽屉，避免按钮静默无效", () => {
  assert.equal(planArtifactTreeExpand({
    contentWidthPx: 480,
    treeWidthPx: 40,
    sessionsCollapsed: true,
  }), "sheet");
});
