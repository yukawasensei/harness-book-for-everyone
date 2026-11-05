import assert from "node:assert/strict";
import { test } from "node:test";
import { fixture, sample } from "./testing/fixtures.js";
import { directions } from "./testing/directions.js";
import { brief } from "./testing/brief.js";
import { ProjectStore } from "./project/store.js";

test("存储边界拒绝未选方向的故事，选定后保存方向来源；新方向清空选择且保留历史", () => {
  const f = fixture({ skipDirections: false });
  try {
    const id = f.project.id;
    assert.throws(() => f.store.writeDraft(id, "story", sample("story")), /先.*propose_directions/);
    assert.deepEqual(f.store.load(id).stages.story.versions, []);
    f.store.saveBrief(id, brief());
    assert.equal(f.store.proposeDirections(id, directions()), 1);
    assert.equal(f.store.readDirections(id).direction_set?.based_on.brief, 1);
    f.store.selectDirection(id, { option_id: "D2", note: "保留结局留白" });
    assert.equal(f.store.writeDraft(id, "story", sample("story")), 1);
    assert.deepEqual(f.store.load(id).provenance?.story?.[1], {
      based_on: { brief: 1, direction_set: 1 }, selected_option_id: "D2",
    });
    f.store.proposeDirections(id, directions());
    assert.equal(f.store.readDirections(id).selection, null);
    assert.throws(() => f.store.writeDraft(id, "story", sample("story")), /propose_directions/);
    assert.equal(f.store.readDirectionVersion(id, 1).options[1].title, "留白");
    assert.equal(f.store.readVersion(id, "story", 1).title, sample("story").title);
    assert.equal(new ProjectStore(f.dir).readDirections(id).current_version, 2);
  } finally { f.cleanup(); }
});

test("只有人可明确跳过方向；跳过来源可追溯，非法选择不改变状态", () => {
  const f = fixture({ skipDirections: false });
  try {
    const id = f.project.id;
    for (const input of [{ option_id: "D1" }, { skip: false }, { skip: true, option_id: "D1" }, { skip: true, note: " " }, { skip: true, extra: true }])
      assert.throws(() => f.store.selectDirection(id, input), /方向/);
    f.store.selectDirection(id, { skip: true, note: "已有明确方向" });
    f.store.writeDraft(id, "story", sample("story"));
    assert.equal(f.store.load(id).provenance?.story?.[1].skipped, true);
    f.store.proposeDirections(id, { options: directions().options.slice(0, 2) });
    assert.throws(() => f.store.selectDirection(id, { option_id: "D3" }), /方向/);
    assert.equal(f.store.readDirections(id).selection, null);
    f.store.selectDirection(id, { skip: true });
    f.store.writeDraft(id, "story", sample("story"));
    assert.deepEqual(f.store.load(id).provenance?.story?.[2], { based_on: { direction_set: 1 }, skipped: true });
  } finally { f.cleanup(); }
});

test("简报变化后人工确认故事有效，仍保留所选方向版本及原始来源", () => {
  const f = fixture({ skipDirections: false });
  try {
    const id = f.project.id;
    f.store.saveBrief(id, brief());
    f.store.proposeDirections(id, directions());
    f.store.selectDirection(id, { option_id: "D2" });
    f.store.writeDraft(id, "story", sample("story")); f.store.adopt(id, "story", 1);
    const next = brief(); next.audience = "青年观众";
    f.store.saveBrief(id, next);
    f.store.confirmValid(id, "story", "受众变化不影响故事方向", true);
    const source = f.store.load(id).provenance?.story?.[1];
    assert.deepEqual(source?.based_on, { brief: 2, direction_set: 1 });
    assert.deepEqual(source?.original_based_on, { brief: 1, direction_set: 1 });
    assert.equal(source?.selected_option_id, "D2");
  } finally { f.cleanup(); }
});
