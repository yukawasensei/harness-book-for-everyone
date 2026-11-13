import assert from "node:assert/strict";
import { test } from "node:test";
import { planArtifactTreeExpand } from "../src/features/workbench/lib/tree-expand-plan.js";

test("按工作台实际宽度决定分栏或局部覆盖，不依赖其它栏状态", () => {
  for (const contentWidthPx of [0, 320, 480, 664, 719, 720, 798, 1024]) {
    for (const sessionsCollapsed of [false, true]) {
      assert.equal(planArtifactTreeExpand({ contentWidthPx, treeWidthPx: 260, sessionsCollapsed }),
        contentWidthPx < 720 ? "overlay" : "inline");
    }
  }
});
