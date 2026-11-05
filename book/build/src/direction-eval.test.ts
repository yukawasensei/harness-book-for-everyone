import assert from "node:assert/strict";
import { basename } from "node:path";
import { test } from "node:test";
import { evaluateCase } from "./eval/evaluate.js";
import { loadCases } from "./eval/report.js";
import { fixture, packageRoot } from "./testing/fixtures.js";
import { ProjectStore } from "./project/store.js";

test("v2 结构评测显式预置 skip 并记录故事来源，仍通过原评分逻辑", async () => {
  const f = fixture({ skipDirections: false });
  try {
    const result = await evaluateCase(packageRoot, f.dir, loadCases(packageRoot)[0], true);
    assert.equal(result.pass, true);
    assert.equal(result.stop_reason, "draft_written");
    assert.ok(result.project);
    const store = new ProjectStore(f.dir), id = basename(result.project);
    assert.equal(store.load(id).provenance?.story?.[1].skipped, true);
    assert.equal(store.readDirections(id).selection?.note, "结构评测使用既定故事方向");
  } finally { f.cleanup(); }
});
