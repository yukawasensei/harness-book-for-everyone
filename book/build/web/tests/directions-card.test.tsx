import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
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

test("DirectionsCard: 默认只露编号、标题与一句差异", () => {
  const html = renderToStaticMarkup(
    <DirectionsCard version={1} options={sampleOptions} />,
  );

  assert.ok(html.includes("故事方向 v1"));
  assert.ok(html.includes("待选择"));
  assert.ok(html.includes("填满时刻表"));
  assert.ok(html.includes("志愿者急于完成时刻表，与修表师为失约时间争执。"));
  assert.ok(html.includes("留给风的一格"));
  assert.ok(html.includes("展开详情"));
  assert.ok(!html.includes("关键选择："));
  assert.ok(!html.includes("结局："));
  assert.ok(!html.includes("简报适配："));
  assert.ok(!html.includes("风险："));
  assert.ok(html.includes("补充意见（可选）"));
  assert.ok(html.includes("按此方向写故事"));
  assert.ok(html.includes("跳过，直接写故事"));
});

test("DirectionOptionItem: 详情字段收在展开详情里，展开后改为收起详情", () => {
  const src = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "../src/features/chat/components/DirectionOptionItem.tsx"),
    "utf8",
  );
  assert.ok(src.includes('detailsOpen ? "收起详情" : "展开详情"'));
  assert.ok(src.includes("关键选择："));
  assert.ok(src.includes("结局："));
  assert.ok(src.includes("简报适配："));
  assert.ok(src.includes("风险："));
  assert.ok(src.includes("Collapsible"));
});

test("DirectionsCard: 未选择时主按钮禁用", () => {
  const html = renderToStaticMarkup(
    <DirectionsCard version={1} options={sampleOptions} />,
  );

  const primaryButtonIndex = html.indexOf("按此方向写故事");
  assert.ok(primaryButtonIndex > 0);
  const buttonSnippet = html.slice(primaryButtonIndex - 200, primaryButtonIndex + 50);
  assert.ok(buttonSnippet.includes("disabled"));
});

test("DirectionsCard: 已选后收成一行，可回看", () => {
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

  assert.ok(html.includes("方向 D2《留给风的一格》"));
  assert.match(html, /aria-expanded="false"/);
  assert.ok(!html.includes("按此方向写故事"));
  assert.ok(!html.includes("跳过，直接写故事"));
  assert.ok(!html.includes("补充意见：保留结尾处的留白"));
});

test("DirectionsCard: 已跳过后收成一行", () => {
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

  assert.ok(html.includes("已跳过方向选择"));
  assert.match(html, /aria-expanded="false"/);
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
  assert.ok(html.includes("展开详情"));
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

  assert.ok(html.includes("方向 D2"));
  assert.ok(!html.includes("已选择故事方向 D2。"));
});

test("方向选项是单选语义：radiogroup 内每项为 radio，并用 aria-checked 表示选中", async () => {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { createElement } = await import("react");
  const { DirectionOptionItem } = await import("../src/features/chat/components/DirectionOptionItem");
  const option = { id: "D1", title: "填满时刻表", logline: "一句差异", choice: "", ending: "", brief_fit: "", risk: "" };
  const on = renderToStaticMarkup(createElement(DirectionOptionItem, { option, selected: true, onSelect: () => {} } as never));
  const off = renderToStaticMarkup(createElement(DirectionOptionItem, { option, selected: false, onSelect: () => {} } as never));
  assert.match(on, /role="radio"[^>]*aria-checked="true"/);
  assert.match(off, /role="radio"[^>]*aria-checked="false"/);
  assert.ok(!on.includes("aria-pressed"));
});

test("M4: DirectionsCard 单选组使用 roving tabindex，仅当前项在 Tab 顺序中并支持方向键循环切换", () => {
  const html = renderToStaticMarkup(
    <DirectionsCard version={1} options={sampleOptions} />,
  );
  const radios = [...html.matchAll(/role="radio"[^>]*tabindex="(-?\d+)"/gi)].map(m => m[1]);
  assert.deepEqual(radios, ["0", "-1"]);
  const itemSrc = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "../src/features/chat/components/DirectionOptionItem.tsx"),
    "utf8",
  );
  assert.match(itemSrc, /ArrowDown/);
  assert.match(itemSrc, /ArrowRight/);
  assert.match(itemSrc, /ArrowUp/);
  assert.match(itemSrc, /ArrowLeft/);
});
