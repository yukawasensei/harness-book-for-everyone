import assert from "node:assert/strict";
import { test } from "node:test";
import { renderBoardMarkdown } from "./contracts/board-export.js";
import { sample } from "./testing/fixtures.js";

test("历史 Markdown 导出保留全部镜头、来源与特殊反引号原文", () => {
  const board = sample("board");
  board.shots[0].final_prompt = "第一行\n```\n<b>原文</b>";
  const result = renderBoardMarkdown(board, 2, { title: "历史片名", basedOn: { story: 1, script: 2, bible: 3 } });
  assert.match(result, /分镜板 v2/);
  assert.match(result, /故事 v1 · 剧本 v2 · 设定集 v3/);
  assert.ok(result.includes("````text\n第一行\n```\n<b>原文</b>\n````"));
  for (const shot of board.shots) assert.ok(result.includes(`## ${shot.shot_id}`));
});
