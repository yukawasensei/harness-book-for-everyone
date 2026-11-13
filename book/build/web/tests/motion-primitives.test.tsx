import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "../src/components/ui/button.js";
import { ScrollArea } from "../src/components/ui/scroll-area.js";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "../src/components/ui/resizable.js";

const here = dirname(fileURLToPath(import.meta.url));

test("动效与层级 Token 在 globals.css 中完整声明", () => {
  const css = readFileSync(join(here, "../src/styles/globals.css"), "utf8");
  // 动效时长与缓动变量
  assert.ok(css.includes("--duration-fast: 80ms;"));
  assert.ok(css.includes("--duration-moderate: 160ms;"));
  assert.ok(css.includes("--duration-slow: 240ms;"));
  assert.ok(css.includes("--duration-fast-exit: 60ms;"));
  assert.ok(css.includes("--duration-moderate-exit: 120ms;"));
  assert.ok(css.includes("--duration-slow-exit: 160ms;"));
  assert.ok(css.includes("--ease-out-fluid: cubic-bezier(0.23, 1, 0.32, 1);"));
  assert.ok(css.includes("--ease-fluid: cubic-bezier(0.4, 0, 0.2, 1);"));

  // 层级刻度变量
  assert.ok(css.includes("--z-sticky: 30;"));
  assert.ok(css.includes("--z-overlay: 40;"));
  assert.ok(css.includes("--z-modal: 50;"));
  assert.ok(css.includes("--z-popover: 60;"));
  assert.ok(css.includes("--z-tooltip: 70;"));

  // Tailwind @theme 映射
  assert.ok(css.includes("--transition-duration-fast: var(--duration-fast);"));
  assert.ok(css.includes("--transition-duration-moderate: var(--duration-moderate);"));
  assert.ok(css.includes("--transition-duration-slow: var(--duration-slow);"));
  assert.ok(css.includes("--z-index-modal: var(--z-modal);"));
  assert.ok(css.includes("--z-index-popover: var(--z-popover);"));
  assert.ok(css.includes("--z-index-tooltip: var(--z-tooltip);"));
  assert.ok(css.includes("--shadow-popover:"));
  assert.ok(css.includes("--shadow-modal:"));
  assert.ok(css.includes("--shadow-press:"));
  assert.ok(css.includes("--shadow-press-strong:"));
  assert.ok(!css.includes("--percentage-97"));

  // 暗色模式弹出层亮度提升一档（0.26 vs 卡片 0.22）
  assert.ok(css.includes("--popover: oklch(0.26 0.01 260);"));

  // prefers-reduced-motion 去除位移与缩放，保留颜色反馈
  assert.ok(css.includes("@media (prefers-reduced-motion: reduce)"));
  assert.ok(css.includes("--tw-enter-scale: 1 !important;"));
  assert.ok(css.includes("--tw-enter-translate-x: 0 !important;"));
});

test("Button 原语支持 hover/active 加深、无 scale、loading 固定宽度", () => {
  // 普通按钮使用 active:shadow-press-strong
  const normalHtml = renderToStaticMarkup(<Button variant="default">提交</Button>);
  assert.ok(normalHtml.includes("active:shadow-press-strong"));
  assert.ok(normalHtml.includes("active:bg-primary/80"));
  assert.ok(!normalHtml.includes("scale-"));

  // subtle 轻描边使用 active:shadow-press
  const subtleHtml = renderToStaticMarkup(<Button variant="subtle">新建项目</Button>);
  assert.ok(subtleHtml.includes("border-border/70"));
  assert.ok(subtleHtml.includes("active:shadow-press"));
  assert.ok(subtleHtml.includes("active:bg-accent/80"));

  // loading 态：文字 invisible 保留占位宽度，绝对居中 AgentOrb（role=presentation），按钮自身 aria-busy
  const loadingHtml = renderToStaticMarkup(<Button loading>保存草稿</Button>);
  assert.ok(loadingHtml.includes("invisible"));
  assert.ok(loadingHtml.includes("保存草稿"));
  assert.ok(loadingHtml.includes('role="presentation"'));
  assert.ok(loadingHtml.includes('width="14"'));
  assert.ok(loadingHtml.includes("agent-orb-spin") || loadingHtml.includes("viewBox=\"0 0 20 20\""));
  assert.ok(!loadingHtml.includes("lucide-loader-2"));
  assert.ok(!loadingHtml.includes("animate-spin"));
  assert.ok(loadingHtml.includes("aria-busy=\"true\""));
});
test("ScrollArea 原语 thumb 4→6px 悬停过渡，保留 Viewport 修复与 forceMount 渐隐", () => {
  const code = readFileSync(join(here, "../src/components/ui/scroll-area.tsx"), "utf8");
  assert.ok(code.includes("constrainWidth && \"[&>div]:!block [&>div]:!min-w-0\""));
  assert.ok(code.includes("type = \"scroll\""));
  assert.ok(code.includes("scrollHideDelay = 600"));
  assert.ok(code.includes("forceMount = true"));
  assert.ok(code.includes("!w-1 group-hover/scrollbar:!w-1.5"));
  assert.ok(code.includes("!h-1 group-hover/scrollbar:!h-1.5"));

  const html = renderToStaticMarkup(
    <ScrollArea className="h-40">
      <div>滚动内容</div>
    </ScrollArea>,
  );
  assert.ok(html.includes("滚动内容"));
});

test("ResizableHandle 支持 hover/drag/focus 三态，透明命中区拓宽至 10px 并配置 z-sticky", () => {
  const html = renderToStaticMarkup(
    <ResizablePanelGroup orientation="horizontal">
      <ResizablePanel defaultSize={50}>左</ResizablePanel>
      <ResizableHandle />
      <ResizablePanel defaultSize={50}>右</ResizablePanel>
    </ResizablePanelGroup>,
  );
  assert.ok(html.includes("hover:bg-ring"));
  assert.ok(html.includes("data-[separator=hover]:bg-ring"));
  assert.ok(html.includes("data-[separator=active]:bg-ring"));
  assert.ok(html.includes("focus-visible:ring-ring"));
  assert.ok(html.includes("focus-visible:bg-ring"));
  assert.ok(html.includes("z-sticky"));
  assert.ok(html.includes("after:w-2.5"));
  // 不对宽度加 transition
  assert.ok(!html.includes("transition-all"));
  assert.ok(html.includes("transition-colors"));
});

test("Dialog / AlertDialog / Sheet 源码采用层级刻度、bg-overlay 与 slow 进出过渡", () => {
  const dialogCode = readFileSync(join(here, "../src/components/ui/dialog.tsx"), "utf8");
  assert.ok(dialogCode.includes("z-overlay"));
  assert.ok(dialogCode.includes("z-modal"));
  assert.ok(dialogCode.includes("bg-overlay"));
  assert.ok(dialogCode.includes("data-[state=open]:duration-slow"));
  assert.ok(dialogCode.includes("data-[state=closed]:duration-slow-exit"));
  assert.ok(dialogCode.includes("zoom-in-97"));
  assert.ok(dialogCode.includes("zoom-out-97"));
  assert.ok(dialogCode.includes("shadow-modal"));

  const alertCode = readFileSync(join(here, "../src/components/ui/alert-dialog.tsx"), "utf8");
  assert.ok(alertCode.includes("z-overlay"));
  assert.ok(alertCode.includes("z-modal"));
  assert.ok(alertCode.includes("bg-overlay"));

  const sheetCode = readFileSync(join(here, "../src/components/ui/sheet.tsx"), "utf8");
  assert.ok(sheetCode.includes("z-overlay"));
  assert.ok(sheetCode.includes("z-modal"));
  assert.ok(sheetCode.includes("bg-overlay"));
  assert.ok(sheetCode.includes("duration-slow"));
});

test("Popover / DropdownMenu / Tooltip 使用刻度与微动效", () => {
  const popoverCode = readFileSync(join(here, "../src/components/ui/popover.tsx"), "utf8");
  assert.ok(popoverCode.includes("z-popover"));
  assert.ok(popoverCode.includes("shadow-popover"));
  assert.ok(popoverCode.includes("duration-moderate"));

  const menuCode = readFileSync(join(here, "../src/components/ui/dropdown-menu.tsx"), "utf8");
  assert.ok(menuCode.includes("z-popover"));
  assert.ok(menuCode.includes("shadow-popover"));
  assert.ok(menuCode.includes("duration-fast"));

  const tooltipCode = readFileSync(join(here, "../src/components/ui/tooltip.tsx"), "utf8");
  assert.ok(tooltipCode.includes("z-tooltip"));
  assert.ok(tooltipCode.includes("slide-in-from-"));
  assert.ok(tooltipCode.includes("delayDuration = 200"));
});
