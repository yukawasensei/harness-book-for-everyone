import assert from "node:assert/strict";
import { test } from "node:test";
import { planArtifactTreeExpand } from "../src/features/workbench/lib/tree-expand-plan.js";
import {
  TREE_INLINE_MIN_WIDTH,
  TREE_PANEL_MIN_WIDTH,
  WORKBENCH_CONTENT_MIN_WIDTH,
} from "../src/features/workbench/lib/tree-panel-storage.js";

test("按工作台实际宽度决定分栏或局部覆盖，阈值为内容最小宽与文件树最小宽之和", () => {
  assert.equal(WORKBENCH_CONTENT_MIN_WIDTH, 360);
  assert.equal(TREE_PANEL_MIN_WIDTH, 200);
  assert.equal(TREE_INLINE_MIN_WIDTH, 560);
  for (const contentWidthPx of [0, 320, 480, 559, 560, 606, 720, 900, 1024]) {
    for (const sessionsCollapsed of [false, true]) {
      assert.equal(
        planArtifactTreeExpand({ contentWidthPx, treeWidthPx: 260, sessionsCollapsed }),
        contentWidthPx < TREE_INLINE_MIN_WIDTH ? "overlay" : "inline",
      );
    }
  }
});
