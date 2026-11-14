import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { TimelineItem } from "../../src/server/protocol.js";
import { ChatPane } from "../src/features/chat/components/ChatPane.js";

function renderNote(fields: Partial<Extract<TimelineItem, { kind: "assistant_note" }>>) {
  return renderToStaticMarkup(<ChatPane items={[{
    kind: "assistant_note", id: "notice", at: "2026-01-01T00:00:00.000Z", text: "暂时无法继续", ...fields,
  }]} placeholder="说说你的想法" onSend={() => {}} />);
}

for (const [notice_kind, icon, title] of [
  ["quota", "clock", "系统提示"],
  ["stale", "circle-alert", "系统提示"],
  ["error", "circle-alert", "系统提示"],
  ["interrupted", "circle-alert", "已停止"],
] as const) {
  test(`ChatPane 按 ${notice_kind} 字段渲染提示，文案不含关键词`, () => {
    const html = renderNote({ notice_kind });
    assert.match(html, new RegExp(title));
    assert.match(html, new RegExp(`lucide-${icon}`));
    assert.match(html, /暂时无法继续/);
  });
}

test("显式 info 以及未归类条目保持普通文本，即使文案含配额、429、待更新和中断", () => {
  for (const fields of [{ notice_kind: "info" as const }, {}]) {
    const html = renderNote({ text: "配额 429 待更新 中断", ...fields });
    assert.doesNotMatch(html, /系统提示/);
    assert.match(html, /配额 429 待更新 中断/);
  }
});
