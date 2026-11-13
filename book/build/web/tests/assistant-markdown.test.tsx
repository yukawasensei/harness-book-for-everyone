import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { AssistantText } from "../src/features/chat/components/AssistantText.js";

test("助手正文将 Markdown 渲染为安全排版，并支持逐字流式输入", () => {
  const text = "先核对**角色**与 `场号`。\n\n- 角色 5 人\n- 地点 2 处\n\n1. 读取故事\n2. 编写剧本\n\n等待审阅。";
  const html = renderToStaticMarkup(<AssistantText text={text} />);
  assert.match(html, /<p[^>]*>先核对<strong[^>]*>角色<\/strong>与 <code[^>]*>场号<\/code>。<\/p>/);
  assert.match(html, /<ul[^>]*><li>角色 5 人<\/li><li>地点 2 处<\/li><\/ul>/);
  assert.match(html, /<ol[^>]*><li>读取故事<\/li><li>编写剧本<\/li><\/ol>/);
  assert.match(html, /<p[^>]*>等待审阅。<\/p>/);

  const unsafe = '<script>alert(1)</script>\n\n<img src="x" onerror="alert(1)">\n\n[链接](javascript:alert(1))\n\n![图片](https://example.com/track.png)';
  const escaped = renderToStaticMarkup(<AssistantText text={unsafe} />);
  assert.doesNotMatch(escaped, /<(?:script|img|iframe)\b|<[^>]+(?:\sonerror=|\shref=)/);
  assert.match(escaped, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

  // 覆盖未闭合的加粗、行内代码、列表和 HTML；已完成内容不因 streaming 开关换成另一套排版。
  for (const source of [text, unsafe]) {
    for (let length = 0; length <= source.length; length++) {
      const partial = source.slice(0, length);
      const streaming = renderToStaticMarkup(<AssistantText text={partial} streaming showHeader={false} />);
      const completed = renderToStaticMarkup(<AssistantText text={partial} showHeader={false} />);
      assert.match(streaming, /aria-hidden="true"/);
      assert.equal(streaming.replace(/<span[^>]*aria-hidden="true"><\/span>/, ""), completed);
      assert.doesNotMatch(streaming, /<(?:script|img|iframe)\b/);
    }
  }
});
