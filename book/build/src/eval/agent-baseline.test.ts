import assert from "node:assert/strict";
import test from "node:test";
import { checkRename, stopForRepeatedFailure } from "./agent-baseline.js";

test("改名缺漏包括未修改的简报、消失的稿件和新增文件中的旧名", () => {
  const before = new Map([["brief.md", "何蔚"], ["story.md", "何蔚上船"], ["script/S01.md", "何蔚：等一下"]]);
  const after = new Map([["brief.md", "何蔚"], ["story.md", "叶澄上船"], ["notes.md", "何蔚"]]);
  assert.deepEqual(checkRename(before, after, "何蔚", "叶澄"), {
    synchronized: false,
    original_paths: ["brief.md", "story.md", "script/S01.md"],
    remaining: ["brief.md", "notes.md"],
    missing_replacement: ["brief.md", "script/S01.md"],
  });
  assert.equal(checkRename(before, new Map([...before].map(([path, text]) => [path, text.replaceAll("何蔚", "叶澄")])), "何蔚", "叶澄").synchronized, true);
  assert.equal(checkRename(new Map(), after, "宋弥", "江遥").synchronized, false);
});

test("只有连续两次同根因才停止", () => {
  assert.equal(stopForRepeatedFailure("length", "length"), true);
  assert.equal(stopForRepeatedFailure("length", "max_turns"), false);
  assert.equal(stopForRepeatedFailure("length", null), false);
  assert.equal(stopForRepeatedFailure(null, null), false);
});
