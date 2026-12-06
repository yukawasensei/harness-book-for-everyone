import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import {
  DeliveryCard,
  DeliveryFileList,
  QuestionAnsweredLine,
  QuestionCard,
  aggregateTimeline,
  resolveQuestionShortcutIndex,
} from "../src/features/chat/index.js";

test("提问卡数字键选择逻辑：支持 1-9 快选并屏蔽组合输入与可编辑区域", () => {
  assert.equal(resolveQuestionShortcutIndex({ key: "1" }, 3), 0);
  assert.equal(resolveQuestionShortcutIndex({ key: "3" }, 3), 2);
  assert.equal(resolveQuestionShortcutIndex({ key: "4" }, 3), null);
  assert.equal(resolveQuestionShortcutIndex({ key: "0" }, 3), null);
  assert.equal(resolveQuestionShortcutIndex({ key: "2", isComposing: true }, 3), null);
  assert.equal(resolveQuestionShortcutIndex({ key: "2", ctrlKey: true }, 3), null);
  assert.equal(resolveQuestionShortcutIndex({ key: "2", metaKey: true }, 3), null);
  assert.equal(resolveQuestionShortcutIndex({ key: "2", shiftKey: true }, 3), null);
  assert.equal(resolveQuestionShortcutIndex({ key: "2", repeat: true }, 3), null);
  assert.equal(resolveQuestionShortcutIndex({ key: "2", defaultPrevented: true }, 3), null);
});

test("提问卡停靠渲染与回答后时间线收拢为一行", () => {
  const html = renderToStaticMarkup(
    <QuestionCard
      question={{
        kind: "question",
        id: "q1",
        at: "2026-12-06T10:00:00Z",
        prompt: "请选择结尾基调",
        options: [
          { id: "a", label: "克制留白", description: "保留空白时刻表" },
          { id: "b", label: "温暖重逢" },
        ],
      }}
      onAnswer={() => {}}
    />,
  );
  assert.match(html, /需要你的选择/);
  assert.match(html, /请选择结尾基调/);
  assert.match(html, /aria-keyshortcuts="1"/);
  assert.match(html, /aria-keyshortcuts="2"/);
  assert.match(html, /<kbd[^>]*>1<\/kbd>/);
  assert.match(html, /确认选择/);
  assert.match(html, /disabled:bg-muted/);

  const answeredHtml = renderToStaticMarkup(
    <QuestionAnsweredLine questionId="q1" prompt="请选择结尾基调" optionLabel="克制留白" />,
  );
  assert.match(answeredHtml, /data-answered-question="q1"/);
  assert.match(answeredHtml, /请选择结尾基调 · 已选：克制留白/);

  const agg = aggregateTimeline([
    { seq: 1, at: "2026-12-06T10:00:00Z", type: "question", run_id: "r1", data: { id: "q1", prompt: "请选择结尾基调", options: [{ id: "a", label: "克制留白" }, { id: "b", label: "温暖重逢" }] } },
    { seq: 2, at: "2026-12-06T10:00:05Z", type: "question_answered", run_id: null, data: { id: "q1", option_id: "a", message_id: "m2", next_run_id: "r2" } },
    { seq: 3, at: "2026-12-06T10:00:05Z", type: "message", run_id: null, data: { id: "m2", role: "user", text: "克制留白", question_id: "q1" } },
  ]);
  assert.equal(agg.pendingCard, null);
  assert.equal(agg.entries.length, 1);
  assert.equal(agg.entries[0].kind, "question_resolved");
});

test("交稿卡展示文件入口、常规采用与改动冲突后按当前版本采用", () => {
  const delivery = {
    kind: "delivery" as const,
    id: "d1",
    at: "2026-12-06T10:00:00Z",
    summary: "分镜与剧本已对齐",
    files: [{ path: "story.md", hash: "h1" }, { path: "board/S01.md", hash: "h2" }],
  };
  const normalHtml = renderToStaticMarkup(
    <DeliveryCard delivery={delivery} onAdopt={() => {}} onRequestChanges={() => {}} />,
  );
  assert.match(normalHtml, /待审交稿/);
  assert.match(normalHtml, /2 个文件/);
  assert.equal(normalHtml.match(/2 个文件/g)?.length, 1);
  assert.match(normalHtml, /aria-expanded="false"/);
  assert.doesNotMatch(normalHtml, /story\.md/);
  assert.doesNotMatch(normalHtml, /board\/S01\.md/);
  assert.match(normalHtml, />采用</);
  assert.match(normalHtml, />要求修改</);

  const expandedFilesHtml = renderToStaticMarkup(
    <DeliveryFileList files={delivery.files} expanded={true} onToggle={() => {}} />,
  );
  assert.match(expandedFilesHtml, /story\.md/);
  assert.match(expandedFilesHtml, /board\/S01\.md/);
  assert.match(expandedFilesHtml, /打开预览/);

  const conflictHtml = renderToStaticMarkup(
    <DeliveryCard
      delivery={delivery}
      conflict={{
        deliveryId: "d1",
        message: "交稿后文件已被修改",
        changed: [
          { path: "story.md", current_hash: "h1-edited" },
          { path: "board/S01.md", current_hash: null },
        ],
      }}
      onAdopt={() => {}}
      onRequestChanges={() => {}}
    />,
  );
  assert.match(conflictHtml, /交稿后文件已被修改/);
  assert.match(conflictHtml, /已改动/);
  assert.match(conflictHtml, /已删除/);
  assert.match(conflictHtml, />按当前版本采用</);
});
