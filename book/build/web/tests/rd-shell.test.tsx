import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { AppShell } from "../src/app/AppShell.js";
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
