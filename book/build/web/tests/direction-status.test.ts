import assert from "node:assert/strict";
import { test } from "node:test";
import type { TimelineItem } from "../../src/server/protocol.js";
import {
  buildDirectionSelection,
  getDirectionStatus,
  isFirstDirectionNote,
} from "../src/features/chat/lib/direction-status.js";

test("getDirectionStatus: 待选择状态", () => {
  const status = getDirectionStatus({ selection: null, isReplaced: false });
  assert.equal(status.label, "待选择");
  assert.equal(status.variant, "outline");
  assert.equal(status.readOnly, false);
});

test("getDirectionStatus: 已选状态（无意见与附意见）", () => {
  const noNote = getDirectionStatus({
    selection: { direction_set: 1, selected_option_id: "D1" },
  });
  assert.equal(noNote.label, "已选 D1");
  assert.equal(noNote.variant, "secondary");
  assert.equal(noNote.readOnly, true);

  const withNote = getDirectionStatus({
    selection: { direction_set: 1, selected_option_id: "D2", note: "注意动作停顿" },
  });
  assert.equal(withNote.label, "已选 D2（附意见）");
  assert.equal(withNote.variant, "secondary");
  assert.equal(withNote.readOnly, true);
});

test("getDirectionStatus: 已跳过状态（无意见与附意见）", () => {
  const skipped = getDirectionStatus({
    selection: { direction_set: 1, skipped: true },
  });
  assert.equal(skipped.label, "已跳过");
  assert.equal(skipped.variant, "secondary");
  assert.equal(skipped.readOnly, true);

  const skippedWithNote = getDirectionStatus({
    selection: { direction_set: 1, skipped: true, note: "已有大纲" },
  });
  assert.equal(skippedWithNote.label, "已跳过（附意见）");
  assert.equal(skippedWithNote.variant, "secondary");
  assert.equal(skippedWithNote.readOnly, true);
});

test("getDirectionStatus: 已被新方向集替代优先于选择状态", () => {
  const replaced = getDirectionStatus({
    selection: { direction_set: 1, selected_option_id: "D2" },
    isReplaced: true,
  });
  assert.equal(replaced.label, "已被新方向集替代");
  assert.equal(replaced.variant, "secondary");
  assert.equal(replaced.readOnly, true);
});

test("buildDirectionSelection: 选择方向与补充意见请求体", () => {
  const res1 = buildDirectionSelection({ selectedId: "D2" });
  assert.deepEqual(res1, { option_id: "D2" });

  const res2 = buildDirectionSelection({ selectedId: "D3", note: " 偏重悬疑感  " });
  assert.deepEqual(res2, { option_id: "D3", note: "偏重悬疑感" });

  assert.throws(
    () => buildDirectionSelection({ selectedId: null }),
    /请先选择一个故事方向/,
  );
});

test("buildDirectionSelection: 跳过请求体", () => {
  const res1 = buildDirectionSelection({ skip: true });
  assert.deepEqual(res1, { skip: true });

  const res2 = buildDirectionSelection({ skip: true, note: "直接写" });
  assert.deepEqual(res2, { skip: true, note: "直接写" });
});

test("isFirstDirectionNote: 只对同一版本的首条笔记返回 true", () => {
  const items: TimelineItem[] = [
    { kind: "user_message", id: "m1", at: "2026-01-01T00:00:00Z", text: "写个故事" },
    {
      kind: "assistant_note",
      id: "n1",
      at: "2026-01-01T00:01:00Z",
      text: "故事方向已提出",
      direction_set: 1,
    },
    {
      kind: "assistant_note",
      id: "n2",
      at: "2026-01-01T00:02:00Z",
      text: "已选择故事方向 D2。",
      direction_set: 1,
    },
    {
      kind: "assistant_note",
      id: "n3",
      at: "2026-01-01T00:03:00Z",
      text: "新故事方向已提出",
      direction_set: 2,
    },
  ];

  assert.equal(isFirstDirectionNote(items, items[1]), true);
  assert.equal(isFirstDirectionNote(items, items[2]), false);
  assert.equal(isFirstDirectionNote(items, items[3]), true);
  assert.equal(isFirstDirectionNote(items, items[0]), false);
});
