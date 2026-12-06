import assert from "node:assert/strict";
import { test } from "node:test";
import { Value } from "typebox/value";
import { ShotSchema, assembleBoard, validateBoardSceneInput } from "./contracts/index.js";
import { boardInput } from "./contracts/board.js";
import { sample } from "./testing/fixtures.js";
import { renderBoardMarkdown } from "./contracts/board-export.js";

test("新镜头 purpose 必填且为 1–120 字的非空创作理由，单场与汇总均拒绝坏值", () => {
  for (const purpose of [undefined, "", "  ", "意".repeat(121), 123]) {
    const shots = boardInput(sample("board")).shots;
    Object.assign(shots[0], { purpose });
    if (purpose === undefined) Reflect.deleteProperty(shots[0], "purpose");
    const shot = structuredClone(shots[0]); Reflect.deleteProperty(shot, "shot_part");
    assert.equal(Value.Check(ShotSchema, shot), false);
    assert.throws(() => validateBoardSceneInput({ scene_id: "S01", shots: shots.slice(0, 2) }, sample("script"), sample("bible")), /purpose.*1.*120/);
    assert.throws(() => assembleBoard({ shots }, sample("script"), sample("bible")), /purpose.*1.*120/);
  }
});

test("purpose 保留原文并导出独立段落，不参与 final_prompt；旧板导出明确未记录", () => {
  for (const purpose of ["意", "🙂".repeat(120), "让观众感受到等待中的不安。\n```\n# 保留原文"]) {
    const input = boardInput(sample("board"));
    Object.assign(input.shots[0], { purpose });
    const before = JSON.stringify(input);
    const board = assembleBoard(input, sample("script"), sample("bible"));
    assert.equal(board.shots[0].purpose, purpose);
    assert.equal(board.shots[0].final_prompt, sample("board").shots[0].final_prompt);
    assert.equal(JSON.stringify(input), before);
    const markdown = renderBoardMarkdown(board, 1, { title: "测试", basedOn: { story: 1, script: 1, bible: 1 } });
    assert.ok(markdown.includes("### 镜头意图\n\n"));
    assert.ok(markdown.includes(purpose));
    assert.ok(markdown.indexOf(purpose) < markdown.indexOf("### 完整提示词"));
  }
  const legacy = sample("board"); Reflect.deleteProperty(legacy.shots[0], "purpose");
  assert.match(renderBoardMarkdown(legacy, 1, { title: "旧板", basedOn: { story: 1, script: 1, bible: 1 } }), /镜头意图\n\n```text\n未记录（旧版）\n```/);
});

test("有对白的镜头必须显式引用角色，空镜可省略对白", () => {
  const input = boardInput(sample("board"));
  Object.assign(input.shots[0], { character_ids: [], action: "空白磁片留在长凳上。", camera: "固定机位", shot_part: "河风穿过空荡候船亭，空白磁片留在长凳上。", dialogue: "程禾：等等。" });
  assert.throws(() => validateBoardSceneInput({ scene_id: "S01", shots: input.shots.slice(0, 2) }, sample("script"), sample("bible")), /S01-01.*dialogue.*character_ids.*加入.*移除对白/);
  assert.throws(() => assembleBoard(input, sample("script"), sample("bible")), /dialogue.*character_ids/);
  delete input.shots[0].dialogue;
  assert.doesNotThrow(() => assembleBoard(input, sample("script"), sample("bible")));
});
