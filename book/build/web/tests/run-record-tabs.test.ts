import assert from "node:assert/strict";
import { test } from "node:test";
import { closeTabInState, defaultTabsState, openArtifactInState, openRunRecordInState, tabTitle } from "../src/features/workbench/lib/tabs.js";

import { parsePersisted, serializeTabs, loadTabs, saveTabs } from "../src/features/workbench/lib/tab-storage.js";

test("旧标签数据完整兼容，工序仍按每道工序单标签打开", () => {
  const state = parsePersisted(JSON.stringify({ openStages: [{ stage: "script", version: 2, anchor: "S01" }], activeId: "artifact:script" }));
  assert.ok(state);
  assert.equal(state.activeId, "artifact:script");
  assert.deepEqual(serializeTabs(state).openStages, [{ stage: "script", version: 2, anchor: "S01" }]);
  assert.equal(openArtifactInState(state, { stage: "script", version: 3 }).tabs.length, 2);
});
test("运行记录按真实记录 ID 打开和聚焦；多记录与工序标签共存且持久化", () => {
  const stage = openArtifactInState(defaultTabsState(), { stage: "script", version: 2, view: "source" });
  const one = openRunRecordInState(stage, "sdk-record");
  const two = openRunRecordInState(one, "sdk-second");
  const focused = openRunRecordInState(two, "sdk-record");
  assert.equal(focused.tabs.length, 4);
  assert.equal(focused.activeId, "run-record:sdk-record");
  const stored = serializeTabs(focused);
  assert.deepEqual(stored.openRuns, ["sdk-record", "sdk-second"]);
  const restored = parsePersisted(JSON.stringify(stored))!;
  assert.equal(restored.activeId, focused.activeId);
  assert.match(tabTitle(restored.tabs[2]), /运行记录.*sdk-record/);
  const closed = closeTabInState(restored, restored.activeId);
  assert.equal(closed.activeId, "artifact:script");
  assert.equal(closed.tabs.length, 3);
  assert.equal(closeTabInState(closed, "overview"), closed);
});
test("损坏存储、未知记录与重复记录可恢复；缺失活动标签回到总览", () => {
  assert.equal(parsePersisted("bad"), null);
  const restored = parsePersisted(JSON.stringify({ openStages: [], openRuns: [null, "../unsafe", "ok", "ok", 2], activeId: "missing" }))!;
  assert.equal(restored.activeId, "overview");
  assert.deepEqual(serializeTabs(restored).openRuns, ["ok"]);
});
test("localStorage 按项目隔离，读写被拒绝时不阻塞工作台", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  const values = new Map<string, string>();
  try {
    Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) } } });
    saveTabs("p1", openRunRecordInState(defaultTabsState(), "a"));
    assert.equal(loadTabs("p1").activeId, "run-record:a");
    assert.equal(loadTabs("p2").activeId, "overview");
    Object.defineProperty(globalThis, "window", { configurable: true, value: { get localStorage() { throw new Error("denied"); } } });
    assert.doesNotThrow(() => saveTabs("p1", defaultTabsState()));
    assert.equal(loadTabs("p1").activeId, "overview");
  } finally {
    if (original) Object.defineProperty(globalThis, "window", original);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("交错打开的工序与运行记录标签恢复原有顺序", () => {
  const run = openRunRecordInState(defaultTabsState(), "r1");
  const stage = openArtifactInState(run, { stage: "script" });
  const mixed = openRunRecordInState(stage, "r2");
  assert.deepEqual(parsePersisted(JSON.stringify(serializeTabs(mixed)))?.tabs.map(tab => tab.id), mixed.tabs.map(tab => tab.id));
});
