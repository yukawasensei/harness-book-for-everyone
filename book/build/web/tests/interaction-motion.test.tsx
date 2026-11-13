import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { computeHighlightBounds, areBoundsEqual } from "../src/hooks/use-follow-highlight.js";
import {
  calculateComposerHeight,
  COMPOSER_MIN_HEIGHT,
  COMPOSER_MAX_HEIGHT,
} from "../src/features/chat/lib/composer-height.js";
import { TreeRow } from "../src/components/common/TreeRow.js";
import { Tabs, TabsList, TabsTrigger, ClosableTabsTrigger } from "../src/components/ui/tabs.js";
import {
  Collapsible,
  CollapsibleContent,
  shouldMountCollapsibleChildren,
} from "../src/components/ui/collapsible.js";
import { Composer } from "../src/features/chat/components/Composer.js";

const here = dirname(fileURLToPath(import.meta.url));

test("跟随悬停纯计算 computeHighlightBounds 正确推导相对坐标与滚动位移", () => {
  const bounds1 = computeHighlightBounds(
    { top: 120, left: 40, width: 200, height: 32 },
    { top: 100, left: 20, width: 300, height: 400 },
    0,
    0,
  );
  assert.equal(bounds1.top, 20);
  assert.equal(bounds1.left, 20);
  assert.equal(bounds1.width, 200);
  assert.equal(bounds1.height, 32);

  const bounds2 = computeHighlightBounds(
    { top: 80, left: 30, width: 180, height: 30 },
    { top: 50, left: 10, width: 250, height: 500 },
    150,
    15,
  );
  assert.equal(bounds2.top, 80 - 50 + 150);
  assert.equal(bounds2.left, 30 - 10 + 15);
  assert.equal(bounds2.width, 180);
  assert.equal(bounds2.height, 30);
});

test("areBoundsEqual 准确判断四值是否变更，防止同一元素内移动引起重复渲染", () => {
  const b1 = { top: 10, left: 20, width: 150, height: 32 };
  const b2 = { top: 10, left: 20, width: 150, height: 32 };
  const bDiffTop = { top: 12, left: 20, width: 150, height: 32 };
  const bDiffLeft = { top: 10, left: 25, width: 150, height: 32 };
  const bDiffWidth = { top: 10, left: 20, width: 160, height: 32 };
  const bDiffHeight = { top: 10, left: 20, width: 150, height: 36 };

  assert.equal(areBoundsEqual(b1, b1), true);
  assert.equal(areBoundsEqual(b1, b2), true);
  assert.equal(areBoundsEqual(b1, bDiffTop), false);
  assert.equal(areBoundsEqual(b1, bDiffLeft), false);
  assert.equal(areBoundsEqual(b1, bDiffWidth), false);
  assert.equal(areBoundsEqual(b1, bDiffHeight), false);
  assert.equal(areBoundsEqual(b1, null), false);
  assert.equal(areBoundsEqual(null, b2), false);
  assert.equal(areBoundsEqual(null, null), true);
});

test("TreeRow 原语携带 data-follow-item、relative z-10 与独立键盘焦点环", () => {
  const html = renderToStaticMarkup(
    <TreeRow active={false} focused={true} depth={1}>
      <span>测试条目</span>
    </TreeRow>,
  );
  assert.ok(html.includes('data-follow-item="true"'));
  assert.ok(html.includes("relative z-10"));
  assert.ok(html.includes("ring-ring ring-1"));

  const activeHtml = renderToStaticMarkup(
    <TreeRow active={true}>
      <span>选中条目</span>
    </TreeRow>,
  );
  assert.ok(activeHtml.includes("bg-accent"));
  assert.ok(activeHtml.includes("text-foreground font-medium"));
});

test("跟随悬停浮层 transition-property 包含 translate 属性以确保平滑滑动", () => {
  const code = readFileSync(join(here, "../src/hooks/use-follow-highlight.tsx"), "utf8");
  assert.ok(code.includes("transition-[translate,width,height,opacity]"));
  assert.ok(!code.includes("transition-[transform,height,width,opacity]"));
});

test("Composer 高度纯计算与常量：限制在 2 行（3.5rem）到 8 行（10.5rem）", () => {
  assert.equal(COMPOSER_MIN_HEIGHT, 56);
  assert.equal(COMPOSER_MAX_HEIGHT, 168);

  assert.deepEqual(calculateComposerHeight(0), { height: 56, overflowY: "hidden" });
  assert.deepEqual(calculateComposerHeight(40), { height: 56, overflowY: "hidden" });
  assert.deepEqual(calculateComposerHeight(88), { height: 88, overflowY: "hidden" });
  assert.deepEqual(calculateComposerHeight(168), { height: 168, overflowY: "hidden" });
  assert.deepEqual(calculateComposerHeight(240), { height: 168, overflowY: "auto" });
});

test("Composer 输入框与 Button loading 间距严格一致，无 4px 宽度跳变", () => {
  const composerCode = readFileSync(join(here, "../src/features/chat/components/Composer.tsx"), "utf8");
  assert.ok(composerCode.includes("min-h-[3.5rem]"));
  assert.ok(composerCode.includes("max-h-[10.5rem]"));
  // 发送按钮不覆写 gap-1，间距由 Button 原语统一决定
  assert.ok(!composerCode.includes("gap-1 h-7.5"));

  const buttonCode = readFileSync(join(here, "../src/components/ui/button.tsx"), "utf8");
  assert.ok(buttonCode.includes("gap-[inherit]"));

  const html = renderToStaticMarkup(
    <Composer
      value="准备运行"
      onChange={() => {}}
      onSend={() => {}}
      sending={true}
    />,
  );
  assert.ok(html.includes("focus-within:border-ring/70"));
  assert.ok(html.includes("focus-visible:ring-0"));
  assert.ok(html.includes("invisible"));
  assert.ok(html.includes("发送"));
  assert.ok(html.includes('role="presentation"'));
  assert.ok(html.includes('width="14"') || html.includes("viewBox=\"0 0 20 20\""));
  assert.ok(!html.includes("animate-spin"));
  assert.ok(!html.includes("lucide-loader-2"));
  assert.ok(html.includes("aria-busy=\"true\""));
});
test("Composer 源码保留中文 IME 组字保护、Enter 触发与 Shift+Enter 换行", () => {
  const code = readFileSync(join(here, "../src/features/chat/components/Composer.tsx"), "utf8");
  assert.ok(code.includes("isComposingRef.current || e.nativeEvent.isComposing"));
  assert.ok(code.includes("onCompositionStart"));
  assert.ok(code.includes("onCompositionEnd"));
  assert.ok(code.includes('e.key === "Enter" && !e.shiftKey'));
  assert.ok(code.includes("const disabled = !!running || !!sending || submitting;"));
});

test("Collapsible 懒挂载与关闭态 a11y：inert / aria-hidden / visibility", () => {
  const css = readFileSync(join(here, "../src/styles/globals.css"), "utf8");
  assert.ok(css.includes("animation: none !important;"));
  assert.ok(!css.includes("@keyframes collapsible-down"));
  assert.ok(!css.includes("@keyframes collapsible-up"));
  // transition 在内层 panel，由 Content[data-state] 驱动；不在 Content 节点本身
  assert.ok(css.includes('[data-slot="collapsible-content-panel"]'));
  assert.ok(css.includes("transition-property: grid-template-rows, visibility"));
  assert.ok(
    css.includes(
      '[data-slot="collapsible-content"][data-state="closed"] > [data-slot="collapsible-content-panel"]',
    ),
  );
  assert.ok(
    css.includes(
      '[data-slot="collapsible-content"][data-state="open"] > [data-slot="collapsible-content-panel"]',
    ),
  );
  assert.ok(css.includes("visibility: hidden"));
  assert.ok(css.includes("visibility: visible"));
  assert.ok(css.includes("transition-delay: 0s, var(--duration-moderate-exit)"));
  // Content 节点选择器不再自带 transition（避免被 Radix 测高清零）
  assert.ok(!css.match(/\[data-slot="collapsible-content"\]\s*\{[^}]*transition-property/s));

  const code = readFileSync(join(here, "../src/components/ui/collapsible.tsx"), "utf8");
  assert.ok(code.includes("forceMount"));
  assert.ok(code.includes("shouldMountCollapsibleChildren"));
  assert.ok(code.includes("inert"));
  assert.ok(code.includes("aria-hidden"));
  assert.ok(code.includes('data-slot="collapsible-content-panel"'));
  assert.ok(code.includes("group/collapsible"));
  assert.ok(code.includes("min-h-0"));
  assert.ok(!code.includes("animate-collapsible-down"));
  assert.ok(!code.includes("h-[var(--radix-collapsible-content-height)]"));

  assert.equal(shouldMountCollapsibleChildren(false, false), false);
  assert.equal(shouldMountCollapsibleChildren(true, false), true);
  assert.equal(shouldMountCollapsibleChildren(false, true), true);
  assert.equal(shouldMountCollapsibleChildren(true, true), true);

  // 初次未展开：子内容不在 DOM
  const neverOpenedHtml = renderToStaticMarkup(
    <Collapsible open={false}>
      <CollapsibleContent>
        <div>初次未展开不应出现</div>
      </CollapsibleContent>
    </Collapsible>,
  );
  assert.ok(!neverOpenedHtml.includes("初次未展开不应出现"));

  // 展开：可见、无 inert / aria-hidden；panel 在 Content 内
  const openHtml = renderToStaticMarkup(
    <Collapsible open={true}>
      <CollapsibleContent>
        <div>展开详情内容</div>
      </CollapsibleContent>
    </Collapsible>,
  );
  assert.ok(openHtml.includes("展开详情内容"));
  assert.ok(openHtml.includes('data-slot="collapsible-content"'));
  assert.ok(openHtml.includes('data-slot="collapsible-content-panel"'));
  assert.ok(openHtml.includes("group/collapsible"));
  assert.ok(!openHtml.includes(" inert"));
  assert.ok(!openHtml.includes('aria-hidden="true"'));
  // Content 节点 class 不含 transition；过渡由 CSS 绑在 panel 上
  const contentOpenTag = openHtml.match(/data-slot="collapsible-content"[^>]*>/)?.[0] ?? "";
  assert.ok(contentOpenTag.includes("group/collapsible"));
  assert.ok(!contentOpenTag.includes("transition"));
  assert.ok(!openHtml.includes("h-[var(--radix-collapsible-content-height)]"));

  // 展开再收起：forceMount 模拟 hasOpened，仍在 DOM 且 inert + aria-hidden；panel 仍在
  const reclosedHtml = renderToStaticMarkup(
    <Collapsible open={false}>
      <CollapsibleContent forceMount>
        <div>收起后仍挂载</div>
      </CollapsibleContent>
    </Collapsible>,
  );
  assert.ok(reclosedHtml.includes("收起后仍挂载"));
  assert.ok(reclosedHtml.includes('data-slot="collapsible-content"'));
  assert.ok(reclosedHtml.includes('data-slot="collapsible-content-panel"'));
  assert.ok(reclosedHtml.includes("inert"));
  assert.ok(reclosedHtml.includes('aria-hidden="true"'));
  const contentClosedTag = reclosedHtml.match(/data-slot="collapsible-content"[^>]*>/)?.[0] ?? "";
  assert.ok(!contentClosedTag.includes("transition"));
});

test("TabsList 与 ClosableTabsTrigger 提供滑块、hover 轻扫与稳定关闭命中区", () => {
  const tabsCode = readFileSync(join(here, "../src/components/ui/tabs.tsx"), "utf8");
  assert.ok(tabsCode.includes("duration-moderate"));
  assert.ok(tabsCode.includes("duration-fast"));
  assert.ok(tabsCode.includes("duration-fast-exit"));
  assert.ok(tabsCode.includes("--tab-active-x"));
  assert.ok(tabsCode.includes("--tab-hover-x"));
  assert.ok(tabsCode.includes("transition-[translate,width,height]"));
  assert.ok(tabsCode.includes("transition-[translate,width,height,opacity]"));

  const html = renderToStaticMarkup(
    <Tabs defaultValue="t1">
      <TabsList>
        <TabsTrigger value="t1">标签 1</TabsTrigger>
        <ClosableTabsTrigger value="t2" closable closeLabel="关闭标签 2">标签 2</ClosableTabsTrigger>
      </TabsList>
    </Tabs>,
  );
  assert.ok(html.includes('data-slot="tabs-list"'));
  assert.ok(html.includes("标签 1"));
  assert.ok(html.includes("标签 2"));
  assert.ok(html.includes("size-5"));
  assert.ok(html.includes("opacity-60"));
  assert.ok(html.includes("hover:opacity-100"));
});

test("WorkbenchTabBar 五阶段固定导航可横向滚动并自动滚入可见区", () => {
  const barCode = readFileSync(
    join(here, "../src/features/workbench/components/WorkbenchTabBar.tsx"),
    "utf8",
  );
  assert.ok(barCode.includes("scrollIntoView({ block: \"nearest\", inline: \"nearest\" })"));
  assert.ok(barCode.includes("overflow-x-auto"));
  assert.ok(barCode.includes("defaultTabsState().tabs.map"));
  assert.ok(!barCode.includes("ClosableTabsTrigger"));
});
