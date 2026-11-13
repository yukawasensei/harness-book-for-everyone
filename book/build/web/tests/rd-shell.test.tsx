import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { AppShell } from "../src/app/AppShell.js";
import {
  LEFT_RAIL_DEFAULT_WIDTH,
  LEFT_RAIL_STORAGE_KEY,
  readLeftCollapsedPreference,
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

  // 3. 跨宽度切换保护：ResizeObserver + 非拖拽保护 + 右栏 defaultSize="100%" 防止宽屏拉宽左栏
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../src/app/AppShell.tsx", import.meta.url), "utf8");
  assert.match(src, /new ResizeObserver/);
  assert.match(src, /userLeftCollapsedRef\.current && !actualCollapsed/);
  assert.match(src, /defaultSize="100%"/);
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
