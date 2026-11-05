import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { STAGES } from "./contracts/index.js";
import { BoardDraft } from "./agent/board-draft.js";
import { boardInput } from "./contracts/board.js";
import { ProjectStore } from "./project/store.js";
import { fixture, sample } from "./testing/fixtures.js";
import { complete, changeBible } from "./testing/provenance.js";

test("确认有效保留原来源与历史字节，重拼装新版本记录模板及原分镜板版本", () => {
  const f = fixture(); try {
    complete(f); const file = f.store.artifactPath(f.project.id, "board", 1), original = readFileSync(file, "utf8");
    const bible = sample("bible"); bible.characters[0].personality += "安静。";
    f.store.writeDraft(f.project.id, "bible", bible); f.store.adopt(f.project.id, "bible", 2, true);
    f.store.confirmValid(f.project.id, "board", "性格补充不改镜头和注入内容", true);
    let p = new ProjectStore(f.dir).load(f.project.id);
    assert.deepEqual(p.provenance?.board?.[1].original_based_on, { story: 1, script: 1, bible: 1 });
    assert.deepEqual(p.provenance?.board?.[1].based_on, { story: 1, script: 1, bible: 2 });
    assert.equal(readFileSync(file, "utf8"), original);
    assert.deepEqual(f.store.readVersion(f.project.id, "board", 1), sample("board"));
    f.store.adopt(f.project.id, "bible", 1, true);
    const appearance = sample("bible"); appearance.characters[0].appearance = appearance.characters[0].appearance.replace("浅灰", "深灰");
    const bibleVersion = f.store.writeDraft(f.project.id, "bible", appearance); f.store.adopt(f.project.id, "bible", bibleVersion, true);
    const version = f.store.reassembleBoard(f.project.id, true);
    p = new ProjectStore(f.dir).load(f.project.id);
    assert.equal(p.stages.board.adopted_version, 1); assert.equal(p.stages.board.reviews?.[version].status, "pending");
    assert.equal(p.provenance?.board?.[version].reassembled_from, 1);
    assert.equal(p.provenance?.board?.[version].assembly_template, "shot-v2");
    assert.equal(readFileSync(file, "utf8"), original);
  } finally { f.cleanup(); }
});

test("分镜板读取拒绝缺失来源、来源缺故事或模板身份篡改，不改历史文件", () => {
  const f = fixture(); try {
    complete(f); const file = join(f.store.projectDir(f.project.id), "project.json"), initial = readFileSync(file, "utf8");
    const artifact = f.store.artifactPath(f.project.id, "board", 1), before = readFileSync(artifact, "utf8");
    for (const mode of ["missing", "story", "template"] as const) {
      const project = JSON.parse(initial);
      if (mode === "missing") delete project.provenance.board;
      if (mode === "story") delete project.provenance.board[1].based_on.story;
      if (mode === "template") project.provenance.board[1].assembly_template = "unknown";
      const raw = JSON.stringify(project); writeFileSync(file, raw);
      assert.throws(() => f.store.readVersion(f.project.id, "board", 1), /来源|模板/);
      assert.equal(readFileSync(file, "utf8"), raw); assert.equal(readFileSync(artifact, "utf8"), before);
    }
  } finally { f.cleanup(); }
});

test("分镜板暂存只持有可写镜头，设定换版拒绝写入/汇总/续跑，重新开始记录新来源", () => {
  const f = fixture(); try {
    for (const stage of STAGES.slice(0, -1)) { f.store.writeDraft(f.project.id, stage, sample(stage)); f.store.adopt(f.project.id, stage, 1); }
    const draft = new BoardDraft(f.store, f.project.id); draft.reset();
    draft.write({ scene_id: "S01", shots: boardInput(sample("board")).shots.filter(s => s.scene_id === "S01") });
    const snapshot = f.store.readStaging(f.project.id, "board")!;
    assert.deepEqual(snapshot.based_on, { story: 1, script: 1, bible: 1 });
    assert.ok(!JSON.stringify(snapshot).includes("final_prompt")); assert.ok(!JSON.stringify(snapshot).includes("injected_ids"));
    changeBible(f);
    const before = JSON.stringify(f.store.readStaging(f.project.id, "board"));
    assert.throws(() => draft.write({ scene_id: "S02", shots: boardInput(sample("board")).shots.filter(s => s.scene_id === "S02") }), /来源已变化/);
    assert.throws(() => draft.finalize(), /来源已变化/);
    const resumed = new BoardDraft(new ProjectStore(f.dir), f.project.id);
    assert.throws(() => resumed.reset(undefined, "resume"), /来源已变化/);
    assert.equal(JSON.stringify(f.store.readStaging(f.project.id, "board")), before);
    assert.deepEqual(f.store.load(f.project.id).stages.board.versions, []);
    resumed.reset(undefined, "restart");
    assert.deepEqual(f.store.readStaging(f.project.id, "board")?.based_on, { story: 1, script: 1, bible: 2 });
    assert.deepEqual(resumed.snapshot().scenes, []);
  } finally { f.cleanup(); }
});
