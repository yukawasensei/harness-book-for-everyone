import assert from "node:assert/strict";
import { test } from "node:test";
import { assembleShotPrompt } from "./contracts/prompts.js";
import { sample } from "./testing/fixtures.js";

test("固定模板按镜头、场景、角色、道具、规格拼装，逐字保留固定描述", () => {
  const bible = sample("bible"), shot = sample("board").shots[0];
  const part = "程禾排齐留言，麦冬将磁片贴在中央，构图留出河面，情绪克制。";
  const item = assembleShotPrompt(shot, bible, part);
  assert.deepEqual(item.injected_ids, ["L01", "C01", "C02", "P01", "P02"]);
  assert.equal(item.final_prompt, `[镜头] ${part}\n[场景] 旧候船亭：${bible.locations[0].description}\n[角色] 程禾：${bible.characters[0].appearance}\n[角色] 麦冬：${bible.characters[1].appearance}\n[道具] 蓝色机械计时器：${bible.props[0].description}\n[道具] 橙色空白磁片：${bible.props[1].description}\n[规格] 景别 全景，机位 ${shot.camera}，时长 ${shot.duration_s} 秒`);
  const other = assembleShotPrompt(sample("board").shots[1], bible, part);
  assert.equal(item.final_prompt.split("\n").find(s => s.startsWith("[角色] 程禾")), other.final_prompt.split("\n").find(s => s.startsWith("[角色] 程禾")));
  bible.characters[0].appearance = `  ${bible.characters[0].appearance}\n保留原文空白。 `;
  assert.ok(assembleShotPrompt(shot, bible, part).final_prompt.includes(bible.characters[0].appearance));
});

const validPart = "程禾排齐留言，麦冬将磁片贴在中央，构图留出河面，情绪克制。";
test("镜头部分粗筛拒绝长度、设定编号、保留标记与镜头外角色及其别名", async () => {
  const { validateShotPart } = await import("./contracts/prompts.js");
  const board = sample("board"), bible = sample("bible");
  bible.characters[2].aliases = ["修表师"];
  for (const [part, error] of [
    ["短", /12.*500/], ["镜".repeat(501), /12.*500/],
    [validPart + "C01", /设定编号/], [validPart + "p99", /设定编号/],
    ...["镜头", "场景", "角色", "道具", "规格"].map(marker => [validPart + `[${marker}]`, /保留标记/] as const),
    [validPart + "陆岑在旁鼓掌", /S01-01.*陆岑.*不在.*角色/], [validPart + "修表师入画", /修表师/],
  ] as const) assert.throws(() => validateShotPart(board.shots[0], bible, part), error);
  for (const part of [validPart, "镜".repeat(12), "镜".repeat(500), "🙂".repeat(12)]) validateShotPart(board.shots[0], bible, part);
  const empty = { ...board.shots[0], character_ids: [] };
  assert.throws(() => validateShotPart(empty, bible, validPart), /程禾.*不在/);
  validateShotPart(empty, bible, "河面留在画面左侧，镜头缓慢推近空白格。");
});
