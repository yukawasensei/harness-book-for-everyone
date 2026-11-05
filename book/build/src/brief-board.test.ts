import assert from "node:assert/strict";
import { test } from "node:test";
import { assembleBoard, boardInput, validateBoard } from "./contracts/board.js";
import { assembleShotPrompt, validateShotPart } from "./contracts/prompts.js";
import { brief } from "./testing/brief.js";
import { fixture, sample } from "./testing/fixtures.js";

test("shot-v2 固定顺序注入已确认风格与所引用实体例外；无简报保留原正文", () => {
  const bible = sample("bible"), script = sample("script"), old = sample("board");
  const input = boardInput(old), value = brief();
  const board = assembleBoard(input, script, bible, value);
  assert.equal(board.assembly_template, "shot-v2");
  const first = board.shots[0].final_prompt;
  assert.match(first, /\[风格\] 媒介：纸偶；色彩：冷灰；光线：一盏暖台灯\n\[例外\] .*：保留真实黄铜材质\n\[规格\]/);
  assert.ok(!first.includes("当代"));
  const withoutProp = { ...input.shots[0], prop_ids: [] };
  assert.ok(!assembleShotPrompt(withoutProp, bible, withoutProp.shot_part, value).final_prompt.includes("[例外]"));
  assert.equal(assembleBoard(input, script, bible).shots[0].final_prompt, old.shots[0].final_prompt);
  const suggested = brief(); suggested.sources.visual_style!.exceptions = "suggested";
  assert.ok(!assembleBoard(input, script, bible, suggested).shots[0].final_prompt.includes("[例外]"));
  assert.doesNotThrow(() => validateBoard(board, script, bible, value));
  for (const marker of ["[风格]", "[例外]"]) assert.throws(() => validateShotPart(input.shots[0], bible, `保留动作和构图，但夹带${marker}文字。`), /保留标记/);
});

test("分镜阶段拒绝不存在的例外目标，即使镜头没有引用该目标", () => {
  const value = brief(); value.visual_style!.exceptions![0].target_id = "P99";
  assert.throws(() => assembleBoard(boardInput(sample("board")), sample("script"), sample("bible"), value), /例外.*P99.*不存在/);
});

test("旧 shot-v1 板按原模板读取；历史版本不因新简报而重新拼装", () => {
  const f = fixture();
  try {
    const id = f.project.id;
    for (const stage of ["story", "script", "bible"] as const) { f.store.writeDraft(id, stage, sample(stage)); f.store.adopt(id, stage, 1); }
    const legacy = sample("board"); legacy.assembly_template = "shot-v1";
    f.store.writeDraft(id, "board", legacy);
    f.store.saveBrief(id, brief());
    assert.deepEqual(f.store.readVersion(id, "board", 1), legacy);
  } finally { f.cleanup(); }
});

test("旧 shot-v1 镜头原本允许的风格字样仍可读取，新输入继续禁止夹带保留标记", () => {
  const bible = sample("bible"), legacy = sample("board");
  legacy.assembly_template = "shot-v1";
  const shot = legacy.shots[0]; shot.shot_part += "纸条上写着[风格]二字，镜头保持平视。";
  Object.assign(shot, assembleShotPrompt(shot, bible, shot.shot_part));
  assert.doesNotThrow(() => validateBoard(legacy, sample("script"), bible));
  assert.throws(() => assembleBoard(boardInput(legacy), sample("script"), bible), /保留标记/);
});
