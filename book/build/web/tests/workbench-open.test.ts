import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultTabsState, openArtifactInState } from "../src/features/workbench/lib/tabs.js";

test("带锚点打开树条目默认切回预览，重复定位和跨工序请求均更新视图", () => {
  const compared = openArtifactInState(defaultTabsState(), { stage: "script", version: 2, view: "compare" });
  const located = openArtifactInState(compared, { stage: "bible", version: null, anchor: "C03" });
  const tab = located.tabs.find(tab => tab.id === located.activeId);
  assert.ok(tab?.kind === "artifact");
  assert.equal(tab.view, "preview");
  assert.equal(tab.version, null);
  assert.equal(tab.viewEpoch, 2);
  const again = openArtifactInState(located, { stage: "bible", anchor: "C03" });
  const repeated = again.tabs.find(tab => tab.id === again.activeId);
  assert.ok(repeated?.kind === "artifact");
  assert.equal(repeated.viewEpoch, 3);
});

test("带锚点的查看变更仍按显式请求打开对比", () => {
  const state = openArtifactInState(defaultTabsState(), { stage: "script", version: 2, anchor: "S02", view: "compare" });
  const tab = state.tabs.find(tab => tab.id === state.activeId);
  assert.ok(tab?.kind === "artifact");
  assert.equal(tab.view, "compare");
});
