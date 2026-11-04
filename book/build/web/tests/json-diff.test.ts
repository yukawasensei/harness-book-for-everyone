import assert from "node:assert/strict";
import { test } from "node:test";
import {
  diffFormattedJson,
  filterChangedLines,
  formatJson,
  resolveDiffBaseVersion,
} from "../src/lib/json-diff.js";

test("formatJson 缩进两空格并末尾换行", () => {
  assert.equal(formatJson({ a: 1 }), '{\n  "a": 1\n}\n');
});

test("resolveDiffBaseVersion：改稿来源优先，否则上一版", () => {
  assert.equal(resolveDiffBaseVersion(3, [1, 2, 3], { revise_from: 1 }), 1);
  assert.equal(resolveDiffBaseVersion(3, [1, 2, 3], { reassembled_from: 2 }), 2);
  assert.equal(resolveDiffBaseVersion(3, [1, 2, 3], null), 2);
  assert.equal(resolveDiffBaseVersion(1, [1], null), null);
  assert.equal(resolveDiffBaseVersion(2, [1, 2], { revise_from: 9 }), 1);
});

test("diffFormattedJson 标记增删行", () => {
  const lines = diffFormattedJson({ title: "旧", n: 1 }, { title: "新", n: 1 });
  const kinds = lines.map(l => l.kind);
  assert.ok(kinds.includes("remove"));
  assert.ok(kinds.includes("add"));
  assert.ok(kinds.includes("equal"));
  assert.ok(lines.some(l => l.kind === "remove" && l.text.includes("旧")));
  assert.ok(lines.some(l => l.kind === "add" && l.text.includes("新")));
});

test("filterChangedLines 只保留增删", () => {
  const lines = diffFormattedJson({ a: 1, b: 2 }, { a: 1, b: 3 });
  const changed = filterChangedLines(lines, true);
  assert.ok(changed.length > 0);
  assert.ok(changed.every(l => l.kind !== "equal"));
  assert.deepEqual(filterChangedLines(lines, false), lines);
});
