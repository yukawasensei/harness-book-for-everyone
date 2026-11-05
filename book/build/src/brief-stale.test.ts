import assert from "node:assert/strict";
import { test } from "node:test";
import { assembleBoard, boardInput } from "./contracts/board.js";
import { BoardDraft } from "./agent/board-draft.js";
import { brief } from "./testing/brief.js";
import { fixture, sample } from "./testing/fixtures.js";

function complete(f: ReturnType<typeof fixture>, adopted = true) {
  const id = f.project.id; f.store.saveBrief(id, brief());
  for (const stage of ["story", "script", "bible"] as const) {
    f.store.writeDraft(id, stage, sample(stage)); f.store.adopt(id, stage, 1);
  }
  const board = assembleBoard(boardInput(sample("board")), sample("script"), sample("bible"), brief());
  f.store.writeDraft(id, "board", board);
  if (adopted) f.store.adopt(id, "board", 1);
  return board;
}
const confirmUpstream = (f: ReturnType<typeof fixture>) => {
  for (const stage of ["story", "script", "bible"] as const) if (f.store.load(f.project.id).stages[stage].status === "stale")
    f.store.confirmValid(f.project.id, stage, "故事、剧本与设定仍然有效", true);
};

test("风格换版使采用/待审分镜待更新；历史按旧简报读取，确认上游后零模型重拼装", () => {
  for (const adopted of [false, true]) {
    const f = fixture();
    try {
      const id = f.project.id, old = complete(f, adopted);
      assert.equal(f.store.load(id).provenance?.board?.[1].based_on.brief, 1);
      const changed = brief(); changed.visual_style!.palette = "暖白";
      f.store.saveBrief(id, changed);
      for (const stage of ["story", "script", "bible", "board"] as const) assert.equal(f.store.load(id).stages[stage].status, "stale", stage);
      assert.deepEqual(f.store.readVersion(id, "board", 1), old);
      confirmUpstream(f);
      assert.equal(f.store.load(id).stages.board.status, "stale", "board 还直接依赖风格，不能随上游确认而清除");
      assert.throws(() => f.store.confirmValid(id, "board", "仍有效", true), adopted ? /拼装原文/ : /只有待更新的采用版本/);
      assert.equal(f.store.reassembleReason(id), null);
      const version = f.store.reassembleBoard(id, true);
      const next = f.store.readVersion(id, "board", version);
      assert.match(next.shots[0].final_prompt, /色彩：暖白/);
      assert.deepEqual(boardInput(next), boardInput(old));
      assert.equal(f.store.load(id).provenance?.board?.[version].based_on.brief, 2);
      assert.equal(f.store.load(id).provenance?.board?.[version].generated_by, "reassemble");
      assert.ok(f.store.readAudit(id).some(row => row.action === "reassemble" && row.model_calls === 0));
    } finally { f.cleanup(); }
  }
});

test("未采用故事也会随简报变化待更新；新故事记录当前简报并可审阅", () => {
  const f = fixture();
  try {
    const id = f.project.id;
    f.store.saveBrief(id, brief()); f.store.writeDraft(id, "story", sample("story"));
    const changed = brief(); changed.genre = "喜剧"; f.store.saveBrief(id, changed);
    assert.equal(f.store.load(id).stages.story.status, "stale");
    const version = f.store.writeDraft(id, "story", sample("story"));
    assert.equal(f.store.load(id).stages.story.status, "pending_review");
    assert.equal(f.store.load(id).provenance?.story?.[version].based_on.brief, 2);
  } finally { f.cleanup(); }
});

test("创作约束变化禁止仅重拼提示词，拒绝不消耗版本；未确认建议修改不使成品过期", () => {
  const f = fixture();
  try {
    const id = f.project.id; complete(f);
    const suggested = brief(); suggested.theme = "建议主题变化"; f.store.saveBrief(id, suggested);
    assert.equal(f.store.load(id).stages.story.status, "adopted");
    assert.equal(f.store.load(id).stages.board.status, "adopted");
    const changed = brief(); changed.must_include.push("新的关键选择"); changed.visual_style!.medium = "木偶";
    f.store.saveBrief(id, changed); confirmUpstream(f);
    assert.throws(() => f.store.reassembleBoard(id, true), /创作约束/);
    assert.deepEqual(f.store.load(id).stages.board.versions, [1]);
  } finally { f.cleanup(); }
});

test("board 业务工具读当前风格，暂存记录简报来源并拒绝在简报换版后续跑", () => {
  const f = fixture();
  try {
    const id = f.project.id; complete(f);
    const draft = new BoardDraft(f.store, id); draft.reset();
    const group = (scene_id: string) => ({ scene_id, shots: boardInput(sample("board")).shots.filter(s => s.scene_id === scene_id) });
    for (const scene of ["S01", "S02", "S03"]) draft.write(group(scene));
    const version = draft.finalize().version;
    assert.match(f.store.readVersion(id, "board", version).shots[0].final_prompt, /\[风格\]/);
    const pending = new BoardDraft(f.store, id); pending.reset(); pending.write(group("S01"));
    assert.equal(f.store.readStaging(id, "board")?.based_on.brief, 1);
    const changed = brief(); changed.visual_style!.palette = "暖白"; f.store.saveBrief(id, changed); confirmUpstream(f);
    assert.throws(() => pending.finalize(), /来源已变化/);
    assert.throws(() => pending.reset(undefined, "resume"), /来源已变化/);
  } finally { f.cleanup(); }
});
