import assert from "node:assert/strict";
import { test } from "node:test";
import type { ProjectDetail } from "../../src/server/protocol.js";
import { closeTabInState, defaultTabsState, openArtifactInState, openBriefInState, openRunRecordInState } from "../src/features/workbench/lib/tabs.js";
import { parsePersisted, serializeTabs, loadTabs, saveTabs } from "../src/features/workbench/lib/tab-storage.js";

const empty = { status: "ready", versions: [], adopted_version: null } as const;
const project = { stages: {
  story: { status: "adopted", versions: [1, 2], adopted_version: 1, reviews: { 1: { status: "adopted" }, 2: { status: "pending" } } },
  script: empty, bible: { status: "adopted", versions: [1], adopted_version: 1 }, board: empty,
} } as unknown as ProjectDetail;

test("右栏固定五阶段，简报始终可进入且阶段不可关闭", () => {
  const state = defaultTabsState();
  assert.deepEqual(state.tabs.map(tab => tab.id), ["brief", "artifact:story", "artifact:script", "artifact:bible", "artifact:board"]);
  assert.equal(state.activeId, "brief");
  assert.deepEqual(closeTabInState(state, "brief"), state);
});

test("旧 overview 与多标签存储回退到待审版，否则最后有稿阶段，否则简报", () => {
  const legacy = JSON.stringify({ openStages: [{ stage: "script", version: 2, anchor: "S01" }], openRuns: ["sdk-record"], activeId: "overview" });
  const pending = parsePersisted(legacy, project)!;
  assert.equal(pending.activeId, "artifact:story");
  const selected = pending.tabs.find(tab => tab.kind === "artifact" && tab.stage === "story");
  assert.ok(selected?.kind === "artifact");
  assert.equal(selected.version, 2);
  const adopted = { ...project, stages: { ...project.stages, story: { ...project.stages.story, versions: [1] } } };
  assert.equal(parsePersisted(legacy, adopted)?.activeId, "artifact:bible");
  assert.equal(parsePersisted(legacy)?.activeId, "brief");
  assert.equal(parsePersisted("bad"), null);
});

test("运行记录按 ID 临时打开并可返回，记录不成为阶段也不持久化", () => {
  const stage = openArtifactInState(defaultTabsState(), { stage: "script", version: 2, anchor: "S02", view: "source" });
  const focused = openRunRecordInState(openRunRecordInState(stage, "sdk-first"), "sdk-second");
  assert.equal(focused.recordId, "sdk-second");
  assert.equal(focused.activeId, "artifact:script");
  assert.equal(focused.tabs.length, 5);
  assert.deepEqual(closeTabInState(focused, "run-record:sdk-second"), stage);
  const restored = parsePersisted(JSON.stringify(serializeTabs(focused)))!;
  assert.equal(restored.activeId, "artifact:script");
  assert.equal(restored.recordId, undefined);
  assert.equal(openRunRecordInState(stage, "../unsafe"), stage);
});

test("新存储分别记住每阶段 version/anchor/view，简报历史版也能恢复", () => {
  const script = openArtifactInState(defaultTabsState(), { stage: "script", version: 2, anchor: "S02", view: "compare" });
  const bible = openArtifactInState(script, { stage: "bible", version: 1, anchor: "C03", view: "source" });
  const brief = openBriefInState(bible, 3);
  const restored = parsePersisted(JSON.stringify(serializeTabs(brief)))!;
  assert.equal(restored.activeId, "brief");
  const briefTab = restored.tabs[0];
  assert.ok(briefTab.kind === "brief");
  assert.equal(briefTab.version, 3);
  const reopened = openArtifactInState(restored, { stage: "script" });
  const selected = reopened.tabs.find(tab => tab.id === reopened.activeId)!;
  assert.ok(selected.kind === "artifact");
  assert.equal(selected.version, 2);
  assert.equal(selected.anchor, "S02");
  assert.equal(selected.view, "compare");
});

test("localStorage 按项目隔离，读写被拒绝时仍可打开工作台", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  const values = new Map<string, string>();
  try {
    Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) } } });
    saveTabs("p1", openArtifactInState(defaultTabsState(), { stage: "script", version: 2, view: "source" }));
    assert.equal(loadTabs("p1").activeId, "artifact:script");
    assert.equal(loadTabs("p2").activeId, "brief");
    Object.defineProperty(globalThis, "window", { configurable: true, value: { get localStorage() { throw new Error("denied"); } } });
    assert.doesNotThrow(() => saveTabs("p1", defaultTabsState()));
    assert.equal(loadTabs("p1").activeId, "brief");
  } finally {
    if (original) Object.defineProperty(globalThis, "window", original);
    else Reflect.deleteProperty(globalThis, "window");
  }
});


test("损坏的新存储过滤非法工序、版本和视图，不恢复记录或重复阶段", () => {
  const state = parsePersisted(JSON.stringify({
    formatVersion: 2,
    openStages: [null, { stage: "unknown" }, { stage: "script", version: -1, anchor: 3, view: "bad" }, { stage: "script", version: 2 }],
    activeId: "run-record:old", openRuns: ["old"], briefVersion: "bad",
  }))!;
  assert.equal(state.activeId, "brief");
  assert.equal(state.tabs.length, 5);
  const script = state.tabs.find(tab => tab.kind === "artifact" && tab.stage === "script");
  assert.ok(script?.kind === "artifact");
  assert.equal(script.version, null);
  assert.equal(script.anchor, null);
  assert.equal(script.view, "preview");
  assert.equal(state.recordId, undefined);
});
