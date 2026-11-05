import assert from "node:assert/strict";
import { test } from "node:test";
import { displayProjectTitle } from "../src/features/sessions/lib/display-project-title.js";

test("旧默认名「新任务」显示为「新项目」；其它名称原样", () => {
  assert.equal(displayProjectTitle("新任务"), "新项目");
  assert.equal(displayProjectTitle("新项目"), "新项目");
  assert.equal(displayProjectTitle("钟表店"), "钟表店");
  assert.equal(displayProjectTitle("未命名项目"), "未命名项目");
  assert.equal(displayProjectTitle("新任务草稿"), "新任务草稿");
});
