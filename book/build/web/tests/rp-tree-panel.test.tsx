import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { Children, isValidElement, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { motion } from "motion/react";
import { ArtifactTreePanel, ArtifactTreeToggle } from "../src/features/workbench/components/ArtifactTreePanel.js";
import { ArtifactTree } from "../src/features/workbench/components/ArtifactTree.js";
import { Button } from "../src/components/ui/button.js";
import { TooltipProvider } from "../src/components/ui/tooltip.js";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Workbench } from "../src/features/workbench/components/Workbench.js";
import { ResizablePanel } from "../src/components/ui/resizable.js";
import { loadTreePanel, saveTreePanel, treePanelStorageKey } from "../src/features/workbench/lib/tree-panel-storage.js";
import { defaultTabsState, openArtifactInState, type OpenArtifactTabInput } from "../src/features/workbench/lib/tabs.js";
import { activeNodeId, visibleActiveId } from "../src/features/workbench/lib/tree-active.js";
import { TreeView } from "../src/features/workbench/components/TreeView.js";

function findElement(node: ReactNode, type: unknown): ReactElement<Record<string, unknown>> {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<Record<string, unknown>>(child)) continue;
    if (child.type === type) return child;
    try { return findElement(child.props.children as ReactNode, type); } catch { /* try siblings */ }
  }
  throw new Error("Element missing");
}
function capturePanel(props: ComponentProps<typeof ArtifactTreePanel>) {
  let layout!: ReactNode;
  function Harness() { layout = ArtifactTreePanel(props); return null; }
  renderToStaticMarkup(<Harness />);
  return layout;
}
function panelState(presentation: "inline" | "overlay" = "inline") {
  return { treeOpen: false, treeWidth: 260, presentation, animateTransitions: true,
    contentRef: { current: null }, treeRef: { current: null },
    setTreeOpen(open: boolean) { this.treeOpen = open; },
    stopTransition() {}, onLayoutChanged() {},
  };
}
const treeProps = { projectId: "p1", project: null, activeTab: defaultTabsState().tabs[0],
  onOpen(_input: OpenArtifactTabInput) {}, onOpenBrief() {}, onOpenRun(_id: string) {} };

test("文件树头部按钮切换展开状态和 aria-pressed，没有弹窗触发器", () => {
  const panel = panelState();
  const toggle = () => ArtifactTreeToggle({ open: panel.treeOpen, onOpenChange: open => panel.setTreeOpen(open) });
  assert.match(renderToStaticMarkup(<TooltipProvider>{toggle()}</TooltipProvider>), /aria-pressed="false"/);
  const click = () => (findElement(toggle(), Button).props.onClick as (event: { detail: number }) => void)({ detail: 1 });
  click();
  assert.equal(panel.treeOpen, true);
  assert.match(renderToStaticMarkup(<TooltipProvider>{toggle()}</TooltipProvider>), /aria-pressed="true"/);
  assert.doesNotMatch(renderToStaticMarkup(<TooltipProvider>{toggle()}</TooltipProvider>), /aria-haspopup="dialog"/);
  click(); assert.equal(panel.treeOpen, false);
});

test("选择阶段、版本、场次、简报和运行记录后仍展开并传递定位参数", () => {
  const panel = panelState(); panel.treeOpen = true;
  let tabs = defaultTabsState(), brief = 0, run = "";
  const layout = capturePanel({ panel, children: <p>稿件</p>, treeProps: { ...treeProps,
    onOpen: input => { tabs = openArtifactInState(tabs, input); },
    onOpenBrief: () => { brief++; }, onOpenRun: id => { run = id; },
  } });
  const tree = findElement(layout, ArtifactTree).props as typeof treeProps;
  for (const input of [{ stage: "story" as const }, { stage: "script" as const, version: 2, anchor: "S02" }]) {
    tree.onOpen(input);
    const tab = tabs.tabs.find(tab => tab.id === tabs.activeId);
    assert.ok(tab?.kind === "artifact"); assert.equal(tab.stage, input.stage);
    if (input.version) { assert.equal(tab.version, 2); assert.equal(tab.anchor, "S02"); }
    assert.equal(panel.treeOpen, true);
  }
  tree.onOpenBrief(); tree.onOpenRun("record-1");
  assert.equal(brief, 1); assert.equal(run, "record-1"); assert.equal(panel.treeOpen, true);
  assert.equal(findElement(layout, ResizablePanel).props.minSize, 360);
});

function mockWindow(t: TestContext, value: unknown) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { configurable: true, value: Object.defineProperties({ addEventListener() {}, removeEventListener() {} }, Object.getOwnPropertyDescriptors(value)) });
  t.after(() => { if (previous) Object.defineProperty(globalThis, "window", previous); else Reflect.deleteProperty(globalThis, "window"); });
}

test("按项目恢复开关和像素宽度，关闭时仍记住宽度", t => {
  const values = new Map<string, string>();
  mockWindow(t, { localStorage: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  } });
  assert.deepEqual(loadTreePanel("p1"), { open: false, width: 260 });
  saveTreePanel("p1", { open: true, width: 312 });
  assert.deepEqual(loadTreePanel("p1"), { open: true, width: 312 });
  assert.deepEqual(loadTreePanel("p2"), { open: false, width: 260 });
  saveTreePanel("p1", { open: false, width: 312 });
  assert.deepEqual(loadTreePanel("p1"), { open: false, width: 312 });
  values.set(treePanelStorageKey("p1"), "bad json");
  assert.deepEqual(loadTreePanel("p1"), { open: false, width: 260 });
  values.set(treePanelStorageKey("p1"), '{"open":"yes","width":-1}');
  assert.deepEqual(loadTreePanel("p1"), { open: false, width: 260 });
});

test("localStorage 读取/写入被拒绝时保持可用", t => {
  mockWindow(t, { get localStorage(): Storage { throw new Error("denied"); } });
  assert.deepEqual(loadTreePanel("p1"), { open: false, width: 260 });
  assert.doesNotThrow(() => saveTreePanel("p1", { open: true, width: 300 }));
});

test("窄栏面板限制在稿件区内、关闭后不可聚焦，具有减少动效规则", () => {
  const panel = panelState("overlay");
  const overlay = findElement(capturePanel({ panel, children: <p>稿件</p>, treeProps }), motion.aside);
  assert.equal(overlay.props.inert, true); assert.equal(overlay.props["aria-hidden"], true);
  assert.match(String(overlay.props.className), /absolute.*right-0/);
  assert.deepEqual(overlay.props.animate, { opacity: 0 });
  assert.equal(overlay.props.initial, false);
  assert.doesNotMatch(String(overlay.props.className), /translate|transition/);
  assert.deepEqual(overlay.props.style, { width: "min(260px, 100%)" });
  assert.doesNotMatch(String(overlay.props.className), /fixed|backdrop/);
});


test("文件树选中态跟随当前稿件：折叠时高亮可见工序行，不把焦点环落在首行", () => {
  const nodes = [
    { id: "brief", kind: "brief" as const, label: "项目简报", openable: true },
    {
      id: "stage:story", kind: "stage" as const, label: "01 故事", openable: true, stage: "story" as const,
      children: [{
        id: "story/versions", kind: "folder" as const, label: "版本", openable: false,
        children: [{
          id: "story/v1", kind: "version" as const, label: "v1", openable: true,
          stage: "story" as const, version: 1, anchor: null,
        }],
      }],
    },
  ];
  const activeTab = { id: "artifact:story", kind: "artifact" as const, stage: "story" as const, version: 1, anchor: null };
  const activeId = activeNodeId(nodes, activeTab);
  assert.equal(activeId, "story/v1");
  const expanded = new Set<string>();
  const displayId = visibleActiveId(nodes, expanded, activeId);
  assert.equal(displayId, "stage:story");

  const html = renderToStaticMarkup(
    <TreeView nodes={nodes} expanded={expanded} activeId={displayId} onExpandedChange={() => {}} onOpen={() => {}} />,
  );
  const storyMark = 'data-tree-id="stage:story"';
  const briefMark = 'data-tree-id="brief"';
  const storyChunk = html.slice(Math.max(0, html.indexOf(storyMark) - 160), html.indexOf(storyMark) + 360);
  const briefChunk = html.slice(Math.max(0, html.indexOf(briefMark) - 160), html.indexOf(briefMark) + 360);
  assert.ok(storyChunk.includes('aria-selected="true"'));
  assert.ok(storyChunk.includes("bg-accent"));
  assert.ok(!briefChunk.includes('aria-selected="true"'));
  // 允许 focus-visible:ring-*；不应有打开即亮的常驻 ring-ring ring-1
  assert.doesNotMatch(briefChunk, /(?:^|[\s"'])ring-ring ring-1/);
});

test("真实 Workbench 从项目记忆恢复开关和宽度，切换项目独立读取", t => {
  const values = new Map([[treePanelStorageKey("saved"), JSON.stringify({ open: true, width: 312 })]]);
  mockWindow(t, { localStorage: { getItem: (key: string) => values.get(key) ?? null } });
  const client = new QueryClient();
  const render = (id: string) => renderToStaticMarkup(
    <QueryClientProvider client={client}><TooltipProvider>
      <Workbench id={id} config={{ mode: "demo", runnable_stages: ["story", "script", "bible", "board"] }} />
    </TooltipProvider></QueryClientProvider>);
  try {
    const saved = render("saved");
    assert.match(saved, /aria-label="文件树" aria-pressed="true"/);
    assert.match(saved, /width:min\(312px, 100%\)/);
    assert.doesNotMatch(saved, /role="dialog"|aria-modal|<h2[^>]*>产物文件树/);
    const fresh = render("fresh");
    assert.match(fresh, /aria-label="文件树" aria-pressed="false"/);
    assert.match(fresh, /width:min\(260px, 100%\)/);
  } finally { client.clear(); }
});
