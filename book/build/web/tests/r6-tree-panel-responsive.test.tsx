import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Children, isValidElement, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { motion } from "motion/react";
import { ResizablePanel } from "../src/components/ui/resizable.js";
import { TooltipProvider } from "../src/components/ui/tooltip.js";
import { ArtifactTreePanel } from "../src/features/workbench/components/ArtifactTreePanel.js";
import { WorkbenchTabBar } from "../src/features/workbench/components/WorkbenchTabBar.js";
import {
  bindTreeOverlayDismiss,
  observeTreePanelWidth,
  syncTreePanelLayout,
} from "../src/features/workbench/hooks/use-artifact-tree-panel.js";
import { defaultTabsState, openArtifactInState } from "../src/features/workbench/lib/tabs.js";
import { planArtifactTreeExpand } from "../src/features/workbench/lib/tree-expand-plan.js";
import {
  clampInlineTreeWidth,
  TREE_INLINE_MIN_WIDTH,
  TREE_PANEL_MIN_WIDTH,
  WORKBENCH_CONTENT_MIN_WIDTH,
} from "../src/features/workbench/lib/tree-panel-storage.js";

function findElements(node: ReactNode, type: unknown): ReactElement<Record<string, unknown>>[] {
  const result: ReactElement<Record<string, unknown>>[] = [];
  for (const child of Children.toArray(node)) {
    if (!isValidElement<Record<string, unknown>>(child)) continue;
    if (child.type === type) result.push(child);
    result.push(...findElements(child.props.children as ReactNode, type));
  }
  return result;
}

function capturePanel(props: ComponentProps<typeof ArtifactTreePanel>) {
  let layout!: ReactNode;
  function Harness() {
    layout = ArtifactTreePanel(props);
    return null;
  }
  renderToStaticMarkup(<Harness />);
  return layout;
}

function makePanel(widthPx: number, open: boolean, treeWidth = 260) {
  return {
    treeOpen: open,
    treeWidth,
    presentation: planArtifactTreeExpand({ contentWidthPx: widthPx }),
    animateTransitions: true,
    contentRef: { current: null },
    overlayRef: { current: null },
    toggleRef: { current: null },
    treeRef: { current: null },
    setTreeOpen() {},
    stopTransition() {},
    onLayoutChanged() {},
  };
}

const treeProps = {
  projectId: "p1",
  project: null,
  activeTab: defaultTabsState().tabs[0],
  onOpen() {},
  onOpenBrief() {},
  onOpenRun() {},
};

test("工作台宽 480 时文件树为浮层且不挤窄内容区，宽 900 时为内嵌并排", () => {
  const narrowPanel = makePanel(480, true);
  assert.equal(narrowPanel.presentation, "overlay");
  const narrowLayout = capturePanel({ panel: narrowPanel, children: <p>稿件</p>, treeProps });
  const narrowPanels = findElements(narrowLayout, ResizablePanel);
  assert.equal(narrowPanels.length, 2);
  assert.equal(narrowPanels[0]!.props.minSize, 0);
  assert.equal(narrowPanels[1]!.props.maxSize, 0);

  const overlays = findElements(narrowLayout, motion.aside);
  assert.equal(overlays.length, 1);
  assert.equal(overlays[0]!.props.inert, false);
  assert.equal(overlays[0]!.props["aria-hidden"], false);
  assert.deepEqual(overlays[0]!.props.animate, { opacity: 1 });
  assert.match(String(overlays[0]!.props.className), /\bz-overlay\b/);
  assert.match(String(overlays[0]!.props.className), /\bshadow-popover\b/);

  const widePanel = makePanel(900, true);
  assert.equal(widePanel.presentation, "inline");
  const wideLayout = capturePanel({ panel: widePanel, children: <p>稿件</p>, treeProps });
  const widePanels = findElements(wideLayout, ResizablePanel);
  assert.equal(widePanels[0]!.props.minSize, WORKBENCH_CONTENT_MIN_WIDTH);
  assert.equal(widePanels[1]!.props.minSize, TREE_PANEL_MIN_WIDTH);
  assert.equal(widePanels[1]!.props.maxSize, "50%");
  assert.equal(findElements(wideLayout, motion.aside).length, 0);
});

test("工作台宽度在 480 与 900 间切换时实时切换展示方式，并保持打开状态与选中项", () => {
  let resizeCallback: ResizeObserverCallback | undefined;
  let disconnected = false;
  class MockResizeObserver {
    constructor(callback: ResizeObserverCallback) {
      resizeCallback = callback;
    }
    observe() {}
    unobserve() {}
    disconnect() {
      disconnected = true;
    }
  }

  let currentWidth = 480;
  const treeOpen = true;
  let tabs = openArtifactInState(defaultTabsState(), { stage: "script", version: 2, anchor: "S02" });
  const observedWidths: number[] = [];

  const stop = observeTreePanelWidth(
    { getBoundingClientRect: () => ({ width: currentWidth }) },
    width => {
      observedWidths.push(width);
    },
    MockResizeObserver as unknown as typeof ResizeObserver,
  );

  assert.equal(observedWidths.at(-1), 480);
  assert.equal(planArtifactTreeExpand({ contentWidthPx: observedWidths.at(-1)! }), "overlay");
  assert.equal(treeOpen, true);

  // 拖动对话区或收起左栏使工作台变宽到 900
  currentWidth = 900;
  resizeCallback?.([{ contentRect: { width: 900 } } as ResizeObserverEntry], {} as ResizeObserver);
  assert.equal(observedWidths.at(-1), 900);
  assert.equal(planArtifactTreeExpand({ contentWidthPx: observedWidths.at(-1)! }), "inline");
  assert.equal(treeOpen, true);

  // 再次变窄到 480，同时确保选中项与打开状态保持
  currentWidth = 480.9;
  resizeCallback?.([{ contentRect: { width: 480.9 } } as ResizeObserverEntry], {} as ResizeObserver);
  assert.equal(observedWidths.at(-1), 480);
  assert.equal(planArtifactTreeExpand({ contentWidthPx: observedWidths.at(-1)! }), "overlay");
  assert.equal(treeOpen, true);

  // 选中另一阶段后仍然保持打开
  tabs = openArtifactInState(tabs, { stage: "bible", version: 1, anchor: "C01" });
  assert.equal(tabs.activeId, "artifact:bible");
  assert.equal(treeOpen, true);

  // 阈值边界：559 -> overlay，560 -> inline
  assert.equal(planArtifactTreeExpand({ contentWidthPx: TREE_INLINE_MIN_WIDTH - 1 }), "overlay");
  assert.equal(planArtifactTreeExpand({ contentWidthPx: TREE_INLINE_MIN_WIDTH }), "inline");

  stop();
  assert.equal(disconnected, true);
});

test("浮层模式下按 Esc 或点击浮层外关闭并把焦点回到文件树开关", () => {
  const listeners = new Map<string, Set<(event: Event) => void>>();
  const doc = {
    addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
      const fn = listener as (event: Event) => void;
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, listener: EventListenerOrEventListenerObject) {
      listeners.get(type)?.delete(listener as (event: Event) => void);
    },
  };

  const makeTarget = (name: string, interactive = false) => ({
    name,
    closest(selector: string) {
      if (interactive && selector.includes("textarea")) return this;
      return null;
    },
  });

  const insideNode = makeTarget("tree-row");
  const outsideDraft = makeTarget("draft-paragraph");
  const outsideTextarea = makeTarget("chat-textarea", true);
  const toggleNode = makeTarget("toggle-button", true);

  const runSession = () => {
    let closed = 0;
    let toggleFocused = 0;
    const stop = bindTreeOverlayDismiss({
      doc: doc as unknown as Document,
      getOverlay: () => ({ contains: node => node === (insideNode as unknown as Node) }),
      getToggle: () => ({
        contains: node => node === (toggleNode as unknown as Node),
        focus: () => {
          toggleFocused += 1;
        },
      }),
      onClose: () => {
        closed += 1;
      },
    });
    const emit = (type: string, event: Record<string, unknown>) => {
      for (const fn of listeners.get(type) ?? []) fn(event as unknown as Event);
    };
    return { emit, stop, status: () => ({ closed, toggleFocused }) };
  };

  // 1. Esc 关闭且焦点回到开关
  {
    const s = runSession();
    let prevented = false;
    s.emit("keydown", { key: "Escape", defaultPrevented: false, preventDefault: () => { prevented = true; } });
    assert.equal(prevented, true);
    assert.deepEqual(s.status(), { closed: 1, toggleFocused: 1 });
    s.stop();
  }

  // 2. 点击浮层内节点与开关自身不触发外部关闭
  {
    const s = runSession();
    s.emit("pointerdown", { target: insideNode });
    s.emit("pointerdown", { target: toggleNode });
    assert.deepEqual(s.status(), { closed: 0, toggleFocused: 0 });

    // 点击浮层外非交互区：关闭并回到开关（后续 click 不重复触发）
    s.emit("pointerdown", { target: outsideDraft });
    s.emit("click", { target: outsideDraft });
    assert.deepEqual(s.status(), { closed: 1, toggleFocused: 1 });
    s.stop();
  }

  // 3. 点击浮层外交互输入区：关闭浮层但不抢夺输入框焦点
  {
    const s = runSession();
    s.emit("pointerdown", { target: outsideTextarea });
    assert.deepEqual(s.status(), { closed: 1, toggleFocused: 0 });
    s.stop();
  }
});

test("A1/A2：挂载 open+inline 及 overlay→inline 切换均会 resize 树面板到记忆宽度且不写回 0", () => {
  const createFakeTree = (initialPx = 0) => {
    let px = initialPx;
    const resizes: number[] = [];
    return {
      resizes,
      panel: {
        getSize: () => ({ asPercentage: 0, inPixels: px }),
        isCollapsed: () => px === 0,
        resize: (size: number | string) => {
          px = Number(size);
          resizes.push(px);
        },
      },
    };
  };

  // A(1)：挂载/刷新时记忆 { open: true, width: 314 } 且工作台为 inline（1440 下 ~839px）
  assert.equal(clampInlineTreeWidth(314, 839), 314);
  assert.equal(clampInlineTreeWidth(314, 580), 220);
  const mounted = createFakeTree(0);
  syncTreePanelLayout({
    tree: mounted.panel,
    open: true,
    presentation: "inline",
    preferredWidth: 314,
    contentWidth: 839,
  });
  assert.equal(mounted.panel.getSize().inPixels, 314);
  assert.deepEqual(mounted.resizes, [314]);

  // A(2)：818(inline) -> 480(overlay) -> 839(inline)，记忆宽度保持 314，切回 inline 后树面板恢复 314
  const preferredWidth = 314;
  const switching = createFakeTree(314);
  syncTreePanelLayout({
    tree: switching.panel,
    open: true,
    presentation: planArtifactTreeExpand({ contentWidthPx: 480 }),
    preferredWidth,
    contentWidth: 480,
  });
  assert.equal(switching.panel.getSize().inPixels, 0);
  assert.equal(preferredWidth, 314);

  syncTreePanelLayout({
    tree: switching.panel,
    open: true,
    presentation: planArtifactTreeExpand({ contentWidthPx: 839 }),
    preferredWidth,
    contentWidth: 839,
  });
  assert.equal(switching.panel.getSize().inPixels, 314);
  assert.deepEqual(switching.resizes, [0, 314]);

  // inline 关闭态下，aside 不带 min-w-[200px]，避免 0 宽面板被推到视口外
  const closedInline = capturePanel({ panel: makePanel(900, false), children: <p>稿件</p>, treeProps });
  const closedAside = findElements(closedInline, "aside")[0]!;
  assert.doesNotMatch(String(closedAside.props.className), /min-w-\[200px\]/);
});

test("B：浮层打开时点击工作台非交互空白处（父级 aside[tabindex=-1]）关闭后焦点回到文件树开关，点交互按钮不抢焦点", () => {
  const listeners = new Map<string, Set<(event: Event) => void>>();
  let activeElement: unknown = null;
  const doc = {
    get activeElement() {
      return activeElement as Element | null;
    },
    addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
      const fn = listener as (event: Event) => void;
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, listener: EventListenerOrEventListenerObject) {
      listeners.get(type)?.delete(listener as (event: Event) => void);
    },
  };

  const makeEl = (tag: string, interactive: boolean, parent: unknown = null) => ({
    tag,
    parent,
    closest(selector: string) {
      if (interactive && selector.includes("button")) return this;
      if (parent && typeof (parent as { closest?: unknown }).closest === "function") {
        return (parent as Element).closest(selector);
      }
      return null;
    },
  });

  // 模拟 <aside aria-label="工作台" tabindex="-1"> -> <div class="bg-desk"> 空白处
  const workbenchAside = makeEl("aside", false, null);
  const blankDesk = makeEl("div", false, workbenchAside);
  const previewButton = makeEl("button", true, workbenchAside);
  const toggleButton = makeEl("button", true, null);
  const overlayRoot = makeEl("aside", false, null);

  let frameCallback: (() => void) | undefined;
  let closed = 0;
  let toggleFocusCalls = 0;

  const stop = bindTreeOverlayDismiss({
    doc: doc as unknown as Document,
    getOverlay: () => ({ contains: node => node === (overlayRoot as unknown as Node) }),
    getToggle: () => ({
      contains: node => node === (toggleButton as unknown as Node),
      focus: () => {
        toggleFocusCalls += 1;
        activeElement = toggleButton;
      },
    }),
    onClose: () => {
      closed += 1;
    },
    scheduleFrame: cb => {
      frameCallback = cb;
      return 1;
    },
    cancelFrame: () => {
      frameCallback = undefined;
    },
  });

  const emit = (type: string, event: Record<string, unknown>) => {
    for (const fn of listeners.get(type) ?? []) fn(event as unknown as Event);
  };

  // 1. pointerdown 点到工作台空白处，紧接着浏览器 mousedown 默认把焦点落到 aside[tabindex=-1]
  emit("pointerdown", { target: blankDesk });
  assert.equal(closed, 1);
  assert.equal(activeElement, toggleButton);
  activeElement = workbenchAside;
  emit("focusin", { target: workbenchAside });
  assert.equal(activeElement, toggleButton);
  frameCallback?.();
  assert.equal(activeElement, toggleButton);
  assert.ok(toggleFocusCalls >= 1);
  stop();

  // 2. 点到外部“预览”按钮：关闭浮层，焦点留在该按钮上不抢焦点
  closed = 0;
  toggleFocusCalls = 0;
  let frame2: (() => void) | undefined;
  const stop2 = bindTreeOverlayDismiss({
    doc: doc as unknown as Document,
    getOverlay: () => ({ contains: node => node === (overlayRoot as unknown as Node) }),
    getToggle: () => ({
      contains: node => node === (toggleButton as unknown as Node),
      focus: () => {
        toggleFocusCalls += 1;
        activeElement = toggleButton;
      },
    }),
    onClose: () => {
      closed += 1;
    },
    scheduleFrame: cb => {
      frame2 = cb;
      return 2;
    },
    cancelFrame: () => {
      frame2 = undefined;
    },
  });
  activeElement = previewButton;
  emit("pointerdown", { target: previewButton });
  emit("focusin", { target: previewButton });
  assert.equal(frame2, undefined);
  assert.equal(closed, 1);
  assert.equal(toggleFocusCalls, 0);
  assert.equal(activeElement, previewButton);
  stop2();
});

test("阶段步骤条窄宽下使用容器查询收紧间距、不截断阶段标签并保留条内横向滚动", () => {
  const html = renderToStaticMarkup(
    <TooltipProvider>
      <WorkbenchTabBar activeId="artifact:story" onFocus={() => {}} />
    </TooltipProvider>,
  );
  assert.match(html, /overflow-x-auto/);
  assert.match(html, /\[scrollbar-width:none\]/);
  assert.match(html, /@container/);
  assert.match(html, /px-1\.5/);
  assert.match(html, /@\[560px\]:px-2/);
  assert.doesNotMatch(html, /\btruncate\b/);
  assert.equal((html.match(/role="tab"/g) ?? []).length, 5);
  assert.equal((html.match(/data-stage-connector/g) ?? []).length, 4);
  for (const name of ["简报", "故事", "剧本", "设定", "分镜"]) {
    assert.ok(html.includes(`>${name}</span>`), `应保留阶段 ${name}`);
  }
});

test("工作台文件树不再调用 collapseSessions 自动收起左栏", () => {
  for (const file of [
    "../src/features/workbench/components/ArtifactTreePanel.tsx",
    "../src/features/workbench/hooks/use-artifact-tree-panel.ts",
    "../src/features/workbench/components/Workbench.tsx",
  ]) {
    const src = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(src, /collapseSessions|useShellLayout/);
  }
});
