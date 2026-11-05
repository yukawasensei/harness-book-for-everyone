import assert from "node:assert/strict";
import { test } from "node:test";
import { createDemoSession } from "./server/demo.js";
import { runStage } from "./agent/run.js";
import { BoardDraft } from "./agent/board-draft.js";
import { boardInput } from "./contracts/board.js";
import { fixture, packageRoot, sample } from "./testing/fixtures.js";

test("离线演示初始化一次简报，分镜业务工具展示风格与实体例外", async () => {
  const f = fixture(); let session;
  try {
    const id = f.project.id;
    session = await createDemoSession({ root: packageRoot, store: f.store, projectId: id, stage: "story" });
    assert.equal(f.store.readBrief(id).current_version, 1);
    assert.equal((await runStage(session, f.store, id, "story")).stop_reason, "draft_written");
    f.store.adopt(id, "story", 1);
    for (const stage of ["script", "bible"] as const) { f.store.writeDraft(id, stage, sample(stage)); f.store.adopt(id, stage, 1); }
    const draft = new BoardDraft(f.store, id); draft.reset();
    for (const scene_id of ["S01", "S02", "S03"]) draft.write({ scene_id, shots: boardInput(sample("board")).shots.filter(s => s.scene_id === scene_id) });
    const board = f.store.readVersion(id, "board", draft.finalize().version);
    assert.match(board.shots[0].final_prompt, /\[风格\]/);
    assert.match(board.shots[0].final_prompt, /\[例外\]/);
    assert.equal(f.store.readBrief(id).versions.length, 1);
  } finally { session?.dispose(); f.cleanup(); }
});
