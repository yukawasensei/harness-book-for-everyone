import assert from "node:assert/strict";
import { test } from "node:test";
import { planArtifactTreeExpand } from "../src/features/workbench/lib/tree-expand-plan.js";

test("文件树在桌面与窄屏均使用抽屉，不再挤压正文或收起项目栏", () => {
  for (const contentWidthPx of [320, 480, 521, 798]) {
    for (const sessionsCollapsed of [false, true]) {
      assert.equal(planArtifactTreeExpand({ contentWidthPx, treeWidthPx: 0, sessionsCollapsed }), "sheet");
    }
  }
});
