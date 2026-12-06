import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { formatLocalDateTime } from "../src/lib/format/date-time.js";
import { UserMessage } from "../src/features/chat/components/UserMessage.js";
import { formatChatMessageTime } from "../src/features/chat/index.js";

test("中文时间固定为年月日与24小时分钟，午夜不显示AM或24点", () => {
  for (const [date, expected] of [
    [new Date(2026, 10, 3, 0, 47), "2026年11月3日 00:47"],
    [new Date(2026, 0, 2, 0, 0), "2026年1月2日 00:00"],
    [new Date(2024, 1, 29, 13, 5), "2024年2月29日 13:05"],
  ] as const) {
    assert.equal(formatLocalDateTime(date), expected);
    assert.equal(formatLocalDateTime(date.toISOString()), expected);
    assert.equal(formatLocalDateTime(date.getTime()), expected);
  }
  for (const value of [null, undefined, "", "无效日期", new Date(NaN)]) assert.equal(formatLocalDateTime(value), "时间未知");
});

test("审计与运行的ISO时间按使用者本地时区显示，不固定服务器时区", () => {
  const source = "import { formatLocalDateTime } from './web/src/lib/format/date-time.ts'; console.log(formatLocalDateTime('2026-11-02T16:47:00.000Z'));";
  for (const [zone, expected] of [["Asia/Taipei", "2026年11月3日 00:47"], ["UTC", "2026年11月2日 16:47"]]) {
    const result = spawnSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", source], { env: { TZ: zone }, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), expected);
  }
});

test("消息保留服务端真实时间戳并使用统一中文格式化函数", () => {
  const started = new Date(2026, 10, 3, 0, 47).toISOString();
  const html = renderToStaticMarkup(<UserMessage text="你好" at={started} />);
  assert.ok(html.includes(`dateTime="${started}"`));
  assert.ok(html.includes("2026年11月3日 00:47"));
  assert.ok(!/AM|PM|11\/3\/2026/.test(html));
});

test("当天对话时间戳只显示 HH:mm，悬停 title 保留完整中文日期", () => {
  const now = new Date(2026, 11, 6, 20, 15);
  assert.deepEqual(formatChatMessageTime(new Date(2026, 11, 6, 8, 5), now), {
    label: "08:05",
    full: "2026年12月6日 08:05",
  });
  assert.deepEqual(formatChatMessageTime(new Date(2026, 11, 5, 8, 5), now), {
    label: "2026年12月5日 08:05",
    full: "2026年12月5日 08:05",
  });

  const today = new Date();
  const full = formatLocalDateTime(today);
  const hhmm = full.slice(full.indexOf(" ") + 1);
  const todayHtml = renderToStaticMarkup(<UserMessage text="今天的消息" at={today.toISOString()} />);
  assert.ok(todayHtml.includes(`title="${full}"`));
  assert.ok(todayHtml.includes(`>${hhmm}</time>`));
});
