import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { TimelineItem } from "../../src/server/protocol.js";
import { DirectionsCard, type DirectionOption } from "../src/features/chat/index.js";
import { ChatPane } from "../src/features/chat/components/ChatPane.js";

const sampleOptions: DirectionOption[] = [
  {
    option_id: "D1",
    title: "填满时刻表",
    logline: "志愿者急于完成时刻表，与修表师为失约时间争执。",
    protagonist_choice: "把旧日失约写进公共时刻表",
    ending: "向众人公开迟到的告别",
    brief_fit: "候船亭与计时器承载具体冲突",
    risk: "公开秘密的代价需要充分铺垫",
  },
  {
    option_id: "D2",
    title: "留给风的一格",
    logline: "志愿者与坚持留白的孩子争执后，选择听完修表师的告别。",
    protagonist_choice: "放下填满表格的目标，陪伴他人等待",
    ending: "时刻表保留一格空白，让告别有自己的时间",
    brief_fit: "三分钟、三个角色与候船亭空间，温柔克制",
    risk: "需要用停顿与具体动作承载含蓄的冲突",
  },
];

test("DirectionsCard: 渲染候选方向与所有字段", () => {
  const html = renderToStaticMarkup(
    <DirectionsCard version={1} options={sampleOptions} />,
  );

  assert.ok(html.includes("故事方向 v1"));
  assert.ok(html.includes("待选择"));
  assert.ok(html.includes("填满时刻表"));
  assert.ok(html.includes("志愿者急于完成时刻表，与修表师为失约时间争执。"));
  assert.ok(html.includes("关键选择："));
  assert.ok(html.includes("把旧日失约写进公共时刻表"));
  assert.ok(html.includes("结局："));
  assert.ok(html.includes("向众人公开迟到的告别"));
  assert.ok(html.includes("简报适配："));
  assert.ok(html.includes("候船亭与计时器承载具体冲突"));
  assert.ok(html.includes("风险："));
  assert.ok(html.includes("公开秘密的代价需要充分铺垫"));

  assert.ok(html.includes("留给风的一格"));
  assert.ok(html.includes("补充意见（可选）"));
  assert.ok(html.includes("按此方向写故事"));
  assert.ok(html.includes("跳过，直接写故事"));
});

test("DirectionsCard: 未选择时主按钮禁用", () => {
  const html = renderToStaticMarkup(
    <DirectionsCard version={1} options={sampleOptions} />,
  );

  // 主按钮应当带 disabled
  const primaryButtonIndex = html.indexOf("按此方向写故事");
  assert.ok(primaryButtonIndex > 0);
  const buttonSnippet = html.slice(primaryButtonIndex - 200, primaryButtonIndex + 50);
  assert.ok(buttonSnippet.includes("disabled"));
});

test("DirectionsCard: 已选 D2（附意见）只读状态", () => {
  const html = renderToStaticMarkup(
    <DirectionsCard
      version={1}
      options={sampleOptions}
      selection={{
        direction_set: 1,
        selected_option_id: "D2",
        note: "保留结尾处的留白",
      }}
    />,
  );

  assert.ok(html.includes("已选 D2（附意见）"));
  assert.ok(html.includes("补充意见：保留结尾处的留白"));
  assert.ok(!html.includes("按此方向写故事"));
  assert.ok(!html.includes("跳过，直接写故事"));
});

test("DirectionsCard: 已跳过状态", () => {
  const html = renderToStaticMarkup(
    <DirectionsCard
      version={1}
      options={sampleOptions}
      selection={{
        direction_set: 1,
        skipped: true,
      }}
    />,
  );

  assert.ok(html.includes("已跳过"));
  assert.ok(!html.includes("按此方向写故事"));
  assert.ok(!html.includes("跳过，直接写故事"));
});

test("DirectionsCard: 已被新方向集替代状态", () => {
  const html = renderToStaticMarkup(
    <DirectionsCard
      version={1}
      options={sampleOptions}
      isReplaced
    />,
  );

  assert.ok(html.includes("已被新方向集替代"));
  assert.ok(!html.includes("按此方向写故事"));
  assert.ok(!html.includes("跳过，直接写故事"));
});

test("ChatPane: 时间线正确展示 DirectionsCard 且折叠后续确认笔记", () => {
  const items: TimelineItem[] = [
    {
      kind: "assistant_note",
      id: "n1",
      at: "2026-01-01T00:00:00Z",
      text: "故事方向已提出，请选择一个方向或明确跳过后继续。",
      direction_set: 1,
    },
    {
      kind: "assistant_note",
      id: "n2",
      at: "2026-01-01T00:01:00Z",
      text: "已选择故事方向 D2。",
      direction_set: 1,
    },
  ];

  const html = renderToStaticMarkup(
    <ChatPane
      items={items}
      placeholder="说说你的想法"
      onSend={() => {}}
      project={{
        id: "p1",
        title: "测试项目",
        format_version: 2,
        updated_at: "2026-01-01T00:00:00Z",
        running: null,
        last_run: null,
        run_blocked_reasons: { story: null, script: null, bible: null, board: null },
        stages: {
          story: { status: "ready", versions: [], adopted_version: null },
          script: { status: "locked", versions: [], adopted_version: null },
          bible: { status: "locked", versions: [], adopted_version: null },
          board: { status: "locked", versions: [], adopted_version: null },
        },
        directions: {
          current_version: 1,
          versions: [1],
          selection: { direction_set: 1, selected_option_id: "D2", note: "原样推进" },
        },
      }}
    />,
  );

  assert.ok(html.includes("故事方向 v1"));
  assert.ok(html.includes("已选 D2（附意见）"));
  // 后续第二条 assistant_note 应被折叠进卡片状态，不再以独立文本条目出现
  assert.ok(!html.includes("已选择故事方向 D2。"));
});
