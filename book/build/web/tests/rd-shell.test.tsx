import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { AppShell } from "../src/app/AppShell.js";
import { CenterRailHeader } from "../src/app/CenterRail.js";
import {
  CHAT_RAIL_DEFAULT_WIDTH,
  CHAT_RAIL_MAX_RATIO,
  CHAT_RAIL_MIN_WIDTH,
  CHAT_RAIL_STORAGE_KEY,
  LEFT_RAIL_DEFAULT_WIDTH,
  LEFT_RAIL_MAX_WIDTH,
  LEFT_RAIL_STORAGE_KEY,
  WORKBENCH_MIN_WIDTH,
  clampChatMaxWidth,
  clampChatRestoreWidth,
  clampDraggedChatLayout,
  computeWorkbenchToggleLayout,
  createWorkbenchToggleHandler,
  readChatWidth,
  readLeftCollapsedPreference,
  writeChatWidth,
  writeLeftCollapsedPreference,
} from "../src/app/shell-layout.js";
import { TooltipProvider } from "../src/components/ui/tooltip.js";

function renderShell(projectTitle = "钟表店") {
  return renderToStaticMarkup(
    <TooltipProvider>
      <AppShell
        projectTitle={projectTitle}
        left={<div>会话</div>}
        center={<div>对话</div>}
        right={<div>工作台</div>}
      />
    </TooltipProvider>,
  );
}

test("RD1 shell：不再渲染旧顶栏常驻说明与已连接文案", () => {
  const html = renderShell();
  assert.doesNotMatch(html, /点击运行后请求模型/);
  assert.doesNotMatch(html, /实时事件已连接/);
});

test("RD1 shell：中栏头有项目名", () => {
  const html = renderShell("钟表店");
  assert.match(html, /钟表店/);
  assert.match(html, /<h2[^>]*>钟表店<\/h2>/);
});

test("RD1 shell：设置按钮有 aria-label", () => {
  const html = renderShell();
  assert.match(html, /aria-label="偏好设置"/);
});

test("R3 shell：三栏使用层次底色 token 且左栏打开项目默认收起为图标窄栏", () => {
  const html = renderShell("钟表店");
  assert.match(html, /\bbg-sidebar\b/);
  assert.match(html, /\bbg-chat\b/);
  assert.match(html, /\bbg-desk\b/);
  assert.match(html, /aria-label="展开项目栏"/);
});

test("VR-V-01：首次打开、刷新记忆、跨宽度切换均保持左栏收起偏好且不自动展开", async () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, val: string) => { store.set(key, val); },
    },
    matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
  };
  try {
    // 1. 首次打开（无 localStorage）：即使在 2270px 宽屏（matchMedia true）也默认收起为 56px 窄栏
    assert.equal(readLeftCollapsedPreference(), true);
    const firstHtml = renderShell("钟表店");
    assert.match(firstHtml, /aria-label="展开项目栏"/);

    // 2. 刷新恢复：用户手动展开后刷新保持展开；手动收起后刷新保持收起
    writeLeftCollapsedPreference(false);
    assert.equal(store.get(LEFT_RAIL_STORAGE_KEY), "false");
    assert.equal(readLeftCollapsedPreference(), false);
    const expandedAfterRefresh = renderShell("钟表店");
    assert.doesNotMatch(expandedAfterRefresh, /aria-label="展开项目栏"/);

    writeLeftCollapsedPreference(true);
    assert.equal(readLeftCollapsedPreference(), true);
    const collapsedAfterRefresh = renderShell("钟表店");
    assert.match(collapsedAfterRefresh, /aria-label="展开项目栏"/);
  } finally {
    if (prevWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = prevWindow;
  }

  // 3. 跨宽度切换保护：ResizeObserver + 非拖拽保护防止宽屏拉宽左栏
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../src/app/AppShell.tsx", import.meta.url), "utf8");
  assert.match(src, /new ResizeObserver/);
  assert.match(src, /userLeftCollapsedRef\.current && !actualCollapsed/);
  assert.doesNotMatch(src, /id="workbench"[^>]*defaultSize="100%"/);
});

test("VR-V2-01：展开 → 刷新，面板固定展开为 200px 且不记忆拖拽宽度", async () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, val: string) => { store.set(key, val); },
    },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  };
  try {
    // 模拟用户在 2270px 下手动展开后刷新（仅记录展开/收起，不记录宽度）
    writeLeftCollapsedPreference(false);
    assert.equal(store.get(LEFT_RAIL_STORAGE_KEY), "false");
    assert.equal(readLeftCollapsedPreference(), false);
    assert.equal(LEFT_RAIL_DEFAULT_WIDTH, 200);

    // 刷新后首次渲染即展开，按钮显示「收起项目栏」，不是窄栏的「展开项目栏」
    const html = renderShell("钟表店");
    assert.match(html, /aria-label="收起项目栏"/);
    assert.doesNotMatch(html, /aria-label="展开项目栏"/);
  } finally {
    if (prevWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = prevWindow;
  }

  // 验证展开时无条件 resize 到 200px（不再受 < 180 误判导致停在 minSize 180px）
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../src/app/AppShell.tsx", import.meta.url), "utf8");
  assert.match(src, /panel\.expand\(\);\s*panel\.resize\(LEFT_RAIL_DEFAULT_WIDTH\)/);
  assert.doesNotMatch(src, /left-width|WidthPreference/);
});

test("R4 shell：对话区宽度上下限（360px ~ 60%，默认 420px）与 localStorage 记忆", () => {
  assert.equal(CHAT_RAIL_MIN_WIDTH, 360);
  assert.equal(CHAT_RAIL_DEFAULT_WIDTH, 420);
  assert.equal(CHAT_RAIL_MAX_RATIO, "60%");
  assert.equal(WORKBENCH_MIN_WIDTH, 480);

  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, val: string) => { store.set(key, val); },
    },
  };
  try {
    assert.equal(readChatWidth(), 420);
    writeChatWidth(540.4);
    assert.equal(store.get(CHAT_RAIL_STORAGE_KEY), "540");
    assert.equal(readChatWidth(), 540);
    // 小于最小宽度时钳制到 360px
    writeChatWidth(200);
    assert.equal(readChatWidth(), 360);
  } finally {
    if (prevWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test("R4 shell：分栏线统一使用 bg-border + col-resize，右栏开关固定右上角，左栏开关在左栏顶部", async () => {
  const html = renderShell("钟表店");
  // 右上角固定工作台开关
  assert.match(html, /aria-label="收起工作台"/);
  assert.match(html, /absolute top-2 right-4 z-sticky size-7/);
  // 中栏头不再包含左右栏开关
  const centerHeaderHtml = renderToStaticMarkup(
    <TooltipProvider>
      <CenterRailHeader projectTitle="钟表店" />
    </TooltipProvider>,
  );
  assert.doesNotMatch(centerHeaderHtml, /展开项目栏|收起项目栏|展开工作台|收起工作台/);
  // 无项目时不渲染右上角工作台开关
  const noProjectHtml = renderToStaticMarkup(
    <TooltipProvider>
      <AppShell hasProject={false} left={<div>会话</div>} center={<div>对话</div>} right={<div>工作台</div>} />
    </TooltipProvider>,
  );
  assert.doesNotMatch(noProjectHtml, /收起工作台|展开工作台/);
  // ResizableHandle 不再用 bg-transparent 覆盖分隔线，具备 col-resize 与 hover 加深
  const { readFileSync } = await import("node:fs");
  const appShellSrc = readFileSync(new URL("../src/app/AppShell.tsx", import.meta.url), "utf8");
  const resizableSrc = readFileSync(new URL("../src/components/ui/resizable.tsx", import.meta.url), "utf8");
  const leftRailSrc = readFileSync(new URL("../src/app/LeftRail.tsx", import.meta.url), "utf8");
  const cssSrc = readFileSync(new URL("../src/styles/globals.css", import.meta.url), "utf8");
  assert.doesNotMatch(appShellSrc, /ResizableHandle[^>]*bg-transparent/);
  assert.match(resizableSrc, /\bbg-border\b/);
  assert.match(resizableSrc, /data-\[separator=hover\]:bg-ring!/);
  assert.match(resizableSrc, /\bcursor-col-resize\b/);
  assert.match(cssSrc, /\[data-separator\]\[data-separator="hover"\][\s\S]*background-color:\s*var\(--ring\)/);
  // 左栏收起/展开开关水平对齐同一 x（pl-panel 与 px-panel 均为 16px）
  assert.match(leftRailSrc, /flex h-11 w-full shrink-0 items-center pl-panel/);
  // 右栏收起时锁定左栏宽（原子 toggleRight + maxSize），展开时恢复对话区宽，且刷新时显式恢复 chat 宽度
  assert.match(appShellSrc, /maxSize=\{LEFT_RAIL_MAX_WIDTH\}/);
  assert.match(appShellSrc, /createWorkbenchToggleHandler\(/);
  assert.match(appShellSrc, /setLayout:\s*layout\s*=>\s*groupRef\.current\?\.setLayout\(layout\)/);
  assert.match(appShellSrc, /id="chat"[\s\S]*maxSize="100%"/);
  assert.doesNotMatch(appShellSrc, /!rightCollapsed\s*\?\s*CHAT_RAIL_MAX_RATIO/);
  assert.match(appShellSrc, /clampChatRestoreWidth\(/);
  assert.equal(LEFT_RAIL_MAX_WIDTH, 320);

  // 验证 computeWorkbenchToggleLayout：1440 / 1024 下右栏收起时左栏不变、剩余全给对话区，再展开恢复对话区宽
  const collapsed1440 = computeWorkbenchToggleLayout({ totalWidth: 1438, leftWidth: 200, chatWidth: 420, collapsingRight: true });
  assert.ok(Math.abs((collapsed1440.sessions / 100) * 1438 - 200) < 0.1);
  assert.ok(Math.abs((collapsed1440.chat / 100) * 1438 - 1238) < 0.1);
  assert.equal(collapsed1440.workbench, 0);

  const expanded1440 = computeWorkbenchToggleLayout({ totalWidth: 1438, leftWidth: 200, chatWidth: 540, collapsingRight: false });
  assert.ok(Math.abs((expanded1440.sessions / 100) * 1438 - 200) < 0.1);
  assert.ok(Math.abs((expanded1440.chat / 100) * 1438 - 540) < 0.1);

  const collapsed1024Narrow = computeWorkbenchToggleLayout({ totalWidth: 1022, leftWidth: 56, chatWidth: 420, collapsingRight: true });
  assert.ok(Math.abs((collapsed1024Narrow.sessions / 100) * 1022 - 56) < 0.1);
  assert.ok(Math.abs((collapsed1024Narrow.chat / 100) * 1022 - 966) < 0.1);
});

test("R4 shell 回归：toggleRight 点击收起工作台时一次性 setLayout（右栏 0、左栏原宽），再展开恢复对话区宽", () => {
  for (const scenario of [
    { name: "1440 左栏展开", totalWidth: 1438, leftWidth: 200, chatWidth: 500 },
    { name: "1024 左栏窄栏", totalWidth: 1022, leftWidth: 56, chatWidth: 420 },
  ]) {
    let collapsed = false;
    let collapseCalls = 0;
    let expandCalls = 0;
    const layouts: Array<{ sessions: number; chat: number; workbench: number }> = [];

    const toggleRight = createWorkbenchToggleHandler({
      getTotalWidth: () => scenario.totalWidth,
      getLeftWidth: () => scenario.leftWidth,
      getChatWidth: () => scenario.chatWidth,
      isRightCollapsed: () => collapsed,
      setRightCollapsed: next => { collapsed = next; },
      setLayout: layout => { layouts.push(layout); },
      collapseRight: () => { collapseCalls += 1; },
      expandRight: () => { expandCalls += 1; },
    });

    // 1. 首次点击「收起工作台」：不走先 collapse 再等 effect 的死锁路径，直接 setLayout 右栏=0、左栏=原宽
    toggleRight();
    assert.equal(collapsed, true, scenario.name);
    assert.equal(collapseCalls, 0, scenario.name);
    assert.equal(layouts.length, 1, scenario.name);
    assert.equal(layouts[0].workbench, 0, scenario.name);
    assert.ok(Math.abs((layouts[0].sessions / 100) * scenario.totalWidth - scenario.leftWidth) < 0.1, scenario.name);
    assert.ok(
      Math.abs((layouts[0].chat / 100) * scenario.totalWidth - (scenario.totalWidth - scenario.leftWidth)) < 0.1,
      scenario.name,
    );

    // 2. 再次点击「展开工作台」：左栏保持原宽，对话区恢复收起前宽度，右栏取剩余
    toggleRight();
    assert.equal(collapsed, false, scenario.name);
    assert.equal(expandCalls, 0, scenario.name);
    assert.equal(layouts.length, 2, scenario.name);
    assert.ok(Math.abs((layouts[1].sessions / 100) * scenario.totalWidth - scenario.leftWidth) < 0.1, scenario.name);
    assert.ok(Math.abs((layouts[1].chat / 100) * scenario.totalWidth - scenario.chatWidth) < 0.1, scenario.name);
    assert.ok(
      Math.abs(
        (layouts[1].workbench / 100) * scenario.totalWidth - (scenario.totalWidth - scenario.leftWidth - scenario.chatWidth),
      ) < 0.1,
      scenario.name,
    );
  }
});

test("R4 shell 回归：拖拽对话区超过 60% 时实际布局与存储值同步钳制，且小数像素取整无 1px 漂移", () => {
  // 1. 1440 / 左栏 56px 下拖到 902px（>60%=864），setLayout 与 writeWidth 均钳制为 864px，避免刷新跳变
  const layouts: Array<{ sessions: number; chat: number; workbench: number }> = [];
  let savedWidth = 0;
  const clamped = clampDraggedChatLayout({
    totalWidth: 1440,
    leftWidth: 56,
    chatWidth: 902,
    setLayout: layout => { layouts.push(layout); },
    writeWidth: width => { savedWidth = width; },
  });
  assert.equal(clamped, 864);
  assert.equal(savedWidth, 864);
  assert.equal(layouts.length, 1);
  assert.ok(Math.abs((layouts[0].chat / 100) * 1440 - 864) < 0.01);
  assert.ok(Math.abs((layouts[0].sessions / 100) * 1440 - 56) < 0.01);
  assert.equal(clampChatMaxWidth(902, 1440), 864);

  // 2. 1024（内容宽 1022，左栏 56）小数像素取整后再换算百分比，消除再展开 1px 漂移
  const roundedExpand = computeWorkbenchToggleLayout({
    totalWidth: 1022,
    leftWidth: 55.6,
    chatWidth: 484.95,
    collapsingRight: false,
  });
  assert.ok(Math.abs((roundedExpand.sessions / 100) * 1022 - 56) < 0.01);
  assert.ok(Math.abs((roundedExpand.chat / 100) * 1022 - 485) < 0.01);
});

test("R4 shell 回归：跨窗口变窄刷新恢复时（存储 862、净宽 1022、左栏 56）工作台 >=480 且未收起", () => {
  // 1. 1440 存下 862 后切到 1024（净宽 1022、左栏 56）：恢复宽度应钳制到 486，工作台 480（>=480 且未收起）
  assert.equal(clampChatRestoreWidth(862, 1022, 56), 486);
  const restored = computeWorkbenchToggleLayout({ totalWidth: 1022, leftWidth: 56, chatWidth: 862, collapsingRight: false });
  const workbenchPx = (restored.workbench / 100) * 1022;
  const chatPx = (restored.chat / 100) * 1022;
  assert.ok(Math.abs(chatPx - 486) < 0.01);
  assert.ok(workbenchPx >= WORKBENCH_MIN_WIDTH - 0.01);
  assert.ok(restored.workbench > 0);

  // 2. 模拟 localStorage 存 862 且视口 1024 刷新渲染：不改写存储意图 862，工作台保持展开（aria-label="收起工作台"）
  const store = new Map<string, string>([
    [CHAT_RAIL_STORAGE_KEY, "862"],
    [LEFT_RAIL_STORAGE_KEY, "true"],
  ]);
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = {
    innerWidth: 1024,
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, val: string) => { store.set(key, val); },
    },
    matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
  };
  try {
    const html = renderShell("钟表店");
    assert.match(html, /aria-label="收起工作台"/);
    assert.equal(readChatWidth(), 862);
  } finally {
    if (prevWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = prevWindow;
  }
});
