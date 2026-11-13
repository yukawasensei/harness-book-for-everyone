import assert from "node:assert/strict";
import { test } from "node:test";
import { createWorkbenchContentStore, defaultTabsState, openArtifactInState } from "../src/features/workbench/lib/tabs.js";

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


test("当前右栏内容可订阅，按项目隔离、相同内容不重复通知，记录临时内容可清空目标", () => {
  const store = createWorkbenchContentStore();
  let changes = 0;
  const stop = store.subscribe("p1", () => { changes++; });
  const content = { kind: "stage" as const, stage: "script" as const, version: 2, anchor: "S02", view: "compare" as const };
  store.publish("p1", content);
  store.publish("p1", { ...content });
  assert.equal(changes, 1);
  assert.deepEqual(store.getSnapshot("p1"), content);
  assert.equal(store.getSnapshot("p2"), null);
  store.publish("p1", null);
  assert.equal(changes, 2);
  assert.equal(store.getSnapshot("p1"), null);
  stop();
  store.publish("p1", content);
  assert.equal(changes, 2);
});

test("工作台保留阶段头、内容和默认收起的内部文件树面板", async () => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
  const { TooltipProvider } = await import("../src/components/ui/tooltip.js");
  const { Workbench } = await import("../src/features/workbench/components/Workbench.js");
  const client = new QueryClient();
  try {
    const html = renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(TooltipProvider, null, createElement(Workbench, {
      id: "p1", config: { mode: "demo", runnable_stages: ["story", "script", "bible", "board"] },
    }))));
    assert.equal((html.match(/role="tab"/g) ?? []).length, 5);
    assert.match(html, /aria-label="文件树"/);
    assert.match(html, /data-workbench-slot="version"/);
    assert.match(html, /data-workbench-slot="actions"/);
    assert.match(html, /data-workbench-slot="more"/);
    assert.match(html, /aria-pressed="false"/);
    assert.doesNotMatch(html, /role="dialog"|工序总览|展开文件树|<h2[^>]*>产物文件树/);
  } finally { client.clear(); }
});
