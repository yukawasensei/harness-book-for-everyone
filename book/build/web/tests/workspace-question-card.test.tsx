import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { WorkspaceEvent } from "../../src/server/protocol.js";
import {
  ChatPane,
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
  const deliveryEvent: WorkspaceEvent = {
    seq: 1, at: delivery.at, type: "delivery", run_id: "r1",
    data: {
      id: delivery.id, summary: delivery.summary, next_step: "把主角改名为叶澄",
      storyboard: { shot_count: 2, duration_s: 60 },
      files: [...delivery.files, { path: "script/S02.md", hash: "h3", auto_listed: true, changed_since_adoption: true },
        { path: "notes/old.md", hash: null, auto_listed: true }],
    },
  };
  const { pendingCard } = aggregateTimeline([deliveryEvent]);
  assert.ok(pendingCard?.kind === "delivery");
  const pendingHtml = renderToStaticMarkup(
    <DeliveryCard delivery={pendingCard} onAdopt={() => {}} onRequestChanges={() => {}} />,
  );
  assert.doesNotMatch(pendingHtml, /采用并继续|建议下一步/);
  assert.match(pendingHtml, /2 镜 · 60 秒/);
  assert.match(pendingHtml, /程序补列：script\/S02\.md、notes\/old\.md/);
  assert.match(pendingHtml, /已采用后又修改：script\/S02\.md/);

  const expandedFilesHtml = renderToStaticMarkup(
    <DeliveryFileList files={pendingCard.files} expanded={true} onToggle={() => {}} />,
  );
  assert.match(expandedFilesHtml, /story\.md/);
  assert.match(expandedFilesHtml, /board\/S01\.md/);
  assert.match(expandedFilesHtml, /打开预览/);
  assert.match(expandedFilesHtml, /notes\/old\.md<\/span><span[^>]*>已删除/);

  const conflictHtml = renderToStaticMarkup(
    <DeliveryCard
      delivery={pendingCard}
      conflict={{
        deliveryId: "d1",
        message: "交稿后文件已被修改",
        changed: [
          { path: "story.md", current_hash: "h1-edited" },
          { path: "board/S01.md", current_hash: null },
        ],
      }}
      onAdopt={() => {}}
      onCancelConflict={() => {}}
      onRequestChanges={() => {}}
    />,
  );
  assert.match(conflictHtml, /交稿后文件已被修改/);
  assert.match(conflictHtml, /已改动/);
  assert.match(conflictHtml, /已删除/);
  assert.match(conflictHtml, />按当前版本采用</);
  assert.match(conflictHtml, />取消</);
  assert.doesNotMatch(conflictHtml, /采用并继续|建议下一步/);
});

test("采用建议随已采用事件重放为一条系统提示", () => {
  const nextStep = "把主角改名为叶澄";
  const at = "2026-12-06T10:00:00Z";
  const delivery: WorkspaceEvent = { seq: 1, at, type: "delivery", run_id: "r1",
    data: { id: "d1", summary: "分镜与剧本已对齐", files: [], next_step: nextStep } };
  const resolution = { seq: 2, at, run_id: "r1" };
  const adopted: WorkspaceEvent = { ...resolution, type: "delivery_decided",
    data: { id: "d1", decision: "adopted", snapshot_id: "s1", next_step: nextStep } };
  function render(events: WorkspaceEvent[]) {
    const timeline = aggregateTimeline(events);
    assert.equal(timeline.pendingCard, null);
    return renderToStaticMarkup(<ChatPane {...timeline} onSend={() => {}} onAnswerQuestion={() => {}}
      onAdoptDelivery={() => {}} onRequestDeliveryChanges={() => {}} />);
  }
  const html = render([delivery, adopted]);
  assert.match(html, /role="status"/);
  assert.equal(html.match(/已采用。建议下一步：把主角改名为叶澄。需要继续请回复确认，也可以直接说想修改的地方。/g)?.length, 1);

  const closedEvents: WorkspaceEvent[] = [
    { ...resolution, type: "delivery_decided", data: { id: "d1", decision: "adopted", snapshot_id: "s1" } },
    { ...resolution, type: "delivery_decided", data: { id: "d1", decision: "changes_requested", note: "重写结尾", next_run_id: "r2" } },
    { ...resolution, type: "card_superseded", data: { id: "d1", kind: "delivery" } },
  ];
  for (const event of closedEvents) assert.doesNotMatch(render([delivery, event]), /建议下一步/);
});
