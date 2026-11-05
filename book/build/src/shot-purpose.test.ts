import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, writeFileSync } from "node:fs";
import { Value } from "typebox/value";
import { ShotSchema, assembleBoard, validateBoardSceneInput } from "./contracts/index.js";
import { boardInput } from "./contracts/board.js";
import { fixture, sample } from "./testing/fixtures.js";
import { storyboardWarnings } from "./contracts/index.js";
import { BoardDraft } from "./agent/board-draft.js";
import { renderBoardMarkdown } from "./contracts/board-export.js";
import { BOARD_PROMPT } from "./agent/prompts.js";
import { DIAGNOSIS_PROMPT } from "./agent/diagnosis.js";
import { DiagnosisReader } from "./agent/diagnosis-reader.js";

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

test("board 诊断能按镜号字段读取并引用 purpose，伪造意图原文被拒绝", () => {
  const f = fixture();
  try {
    for (const stage of ["story", "script", "bible"] as const) {
      f.store.writeDraft(f.project.id, stage, sample(stage)); f.store.adopt(f.project.id, stage, 1);
    }
    f.store.writeDraft(f.project.id, "board", sample("board"));
    const reader = new DiagnosisReader(f.store, f.project.id, "board", 1);
    const target = reader.readTarget().artifact as ReturnType<typeof sample<"board">>;
    const purpose = target.shots[0].purpose; assert.ok(purpose);
    const issue = { issue_id: "I01", dimension: "filmability", location: "S01-01.purpose", quote: purpose,
      problem: "意图尚未得到镜头支持", cause: "重点分散", fix: "让构图聚焦空白格", severity: "minor" };
    assert.doesNotThrow(() => reader.validate({ summary: "检查镜头意图", issues: [issue] }));
    assert.throws(() => reader.validate({ summary: "检查镜头意图", issues: [{ ...issue, quote: "原文没有这段意图" }] }), /原文不符/);
  } finally { f.cleanup(); }
});

test("分镜与诊断提示要求意图驱动镜头语言，风格交给程序注入", () => {
  assert.match(BOARD_PROMPT, /先.*purpose.*再.*景别.*运镜/);
  assert.match(BOARD_PROMPT, /同一场相邻镜头.*purpose.*不应雷同/);
  assert.match(BOARD_PROMPT, /purpose.*不.*final_prompt/);
  assert.match(BOARD_PROMPT, /视觉风格.*程序.*注入.*不.*复述/);
  assert.match(BOARD_PROMPT, /1–30.*动作量.*时长/);
  assert.match(BOARD_PROMPT, /先…再….*→/);
  assert.match(DIAGNOSIS_PROMPT, /分镜.*purpose/);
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

test("组合运镜逐段标顺序则通过，缺顺序只警告且仍能暂存、汇总与采用", () => {
  const board = sample("board");
  for (const camera of ["固定机位", "缓慢推近", "先推近再横移", "推近→横移", "横移后缓慢拉远", "推近，然后横移，随后升高"]) {
    board.shots[0].camera = camera;
    assert.deepEqual(storyboardWarnings(board, sample("story")), [], camera);
  }
  for (const camera of ["推近并横移", "推近、环绕、拉远", "先推近再横移并升高"]) {
    board.shots[0].camera = camera;
    assert.match(storyboardWarnings(board, sample("story"))[0], /S01-01.*camera.*先.*再.*→.*人工/);
  }
  const f = fixture();
  try {
    for (const stage of ["story", "script", "bible"] as const) {
      f.store.writeDraft(f.project.id, stage, sample(stage)); f.store.adopt(f.project.id, stage, 1);
    }
    const draft = new BoardDraft(f.store, f.project.id), input = boardInput(board);
    for (const scene_id of ["S01", "S02", "S03"]) {
      draft.write({ scene_id, shots: input.shots.filter(shot => shot.scene_id === scene_id) });
    }
    const result = draft.finalize();
    assert.equal(result.warnings.length, 1);
    assert.match(result.warnings[0], /组合运镜/);
    assert.equal(f.store.adopt(f.project.id, "board", 1).stages.board.status, "adopted");
    board.shots.forEach(shot => { shot.duration_s = 1; });
    assert.equal(storyboardWarnings(board, sample("story")).length, 2);
  } finally { f.cleanup(); }
});

test("有对白的镜头必须显式引用角色，空镜可省略对白", () => {
  const input = boardInput(sample("board"));
  Object.assign(input.shots[0], { character_ids: [], action: "空白磁片留在长凳上。", camera: "固定机位", shot_part: "河风穿过空荡候船亭，空白磁片留在长凳上。", dialogue: "程禾：等等。" });
  assert.throws(() => validateBoardSceneInput({ scene_id: "S01", shots: input.shots.slice(0, 2) }, sample("script"), sample("bible")), /S01-01.*dialogue.*character_ids.*加入.*移除对白/);
  assert.throws(() => assembleBoard(input, sample("script"), sample("bible")), /dialogue.*character_ids/);
  delete input.shots[0].dialogue;
  assert.doesNotThrow(() => assembleBoard(input, sample("script"), sample("bible")));
});

test("单镜时长 1–30 秒含边界，越界在单场、汇总与保存版本复核时拒绝", async () => {
  const { validateBoard } = await import("./contracts/board.js");
  for (const duration_s of [0.9, 30.1, 0, -1]) {
    const input = boardInput(sample("board")); input.shots[0].duration_s = duration_s;
    assert.throws(() => validateBoardSceneInput({ scene_id: "S01", shots: input.shots.slice(0, 2) }, sample("script"), sample("bible")), /S01-01.*duration_s.*1.*30.*拆分/);
    assert.throws(() => assembleBoard(input, sample("script"), sample("bible")), /duration_s.*1.*30/);
    const board = sample("board"); board.shots[0].duration_s = duration_s;
    assert.throws(() => validateBoard(board, sample("script"), sample("bible")), /duration_s.*1.*30/);
  }
  for (const duration_s of [1, 1.5, 30]) {
    const input = boardInput(sample("board")); input.shots[0].duration_s = duration_s;
    assert.doesNotThrow(() => assembleBoard(input, sample("script"), sample("bible")));
  }
});

test("旧板缺 purpose 读取和采用不迁移，新写入必须补齐且拒绝时不落盘", () => {
  const f = fixture();
  try {
    for (const stage of ["story", "script", "bible"] as const) {
      f.store.writeDraft(f.project.id, stage, sample(stage)); f.store.adopt(f.project.id, stage, 1);
    }
    const legacy = sample("board");
    for (const shot of legacy.shots) Reflect.deleteProperty(shot, "purpose");
    assert.throws(() => f.store.writeDraft(f.project.id, "board", legacy), /purpose.*1.*120/);
    assert.deepEqual(f.store.load(f.project.id).stages.board.versions, []);
    f.store.writeDraft(f.project.id, "board", sample("board"));
    const path = f.store.artifactPath(f.project.id, "board", 1);
    for (const template of ["shot-v1", "shot-v2"] as const) {
      legacy.assembly_template = template;
      const project = f.store.load(f.project.id);
      project.provenance!.board![1].assembly_template = template;
      writeFileSync(f.store.projectDir(f.project.id) + "/project.json", JSON.stringify(project));
      const raw = JSON.stringify(legacy); writeFileSync(path, raw);
      assert.deepEqual(f.store.readVersion(f.project.id, "board", 1), legacy);
      assert.doesNotThrow(() => f.store.adopt(f.project.id, "board", 1));
      assert.equal(readFileSync(path, "utf8"), raw);
      assert.throws(() => assembleBoard(boardInput(legacy), sample("script"), sample("bible")), /purpose/);
    }
  } finally { f.cleanup(); }
});
