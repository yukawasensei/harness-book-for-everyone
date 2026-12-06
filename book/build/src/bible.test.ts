import assert from "node:assert/strict";
import { test } from "node:test";
import { validateArtifact, validateBibleCoverage, type Artifacts } from "./contracts/index.js";
import { sample } from "./testing/fixtures.js";

function rejected(change: (bible: Artifacts["bible"]) => void, reason: RegExp) {
  const bible = sample("bible"); change(bible);
  assert.throws(() => { validateArtifact("bible", bible); validateBibleCoverage(bible, sample("script")); }, reason);
}

test("设定集缺台词角色时指出名称与出场场次", () => {
  rejected(bible => { bible.characters = bible.characters.filter(character => character.name !== "麦冬"); }, /覆盖检查.*麦冬.*S01/s);
});
for (const group of ["characters", "props", "locations"] as const) {
  test(`${group} 出场场次不存在、空列表、重复场号、缺字段都拒绝`, () => {
    rejected(b => { b[group][0].appears_in = ["S99"]; }, /出场场次.*S99.*不存在/);
    rejected(b => { b[group][0].appears_in = []; }, /schema 不合规/);
    rejected(b => { b[group][0].appears_in = ["S01", "S01"]; }, /schema 不合规/);
    rejected(b => { Reflect.deleteProperty(b[group][0], "appears_in"); }, /出场场次.*appears_in.*重新抽取/);
  });
  test(`${group} ID 唯一且为正的两位分类编号`, () => {
    rejected(b => { b[group].push(structuredClone(b[group][0]) as never); }, /编号重复/);
    for (const id of ["C1", "../outside", "L00", "P001"]) rejected(b => { b[group][0].id = id; }, /schema 不合规/);
  });
}
test("每场至少关联一个地点；角色出场场次必须覆盖其台词", () => {
  rejected(b => { b.locations[0].appears_in = ["S01"]; }, /S03.*缺少关联地点/);
  rejected(b => { b.characters[0].appears_in = ["S01"]; }, /程禾.*出场场次.*S02/);
});
test("同名或别名跨角色歧义、空别名与重复别名拒绝", () => {
  rejected(b => { b.characters[1].name = b.characters[0].name; }, /称呼.*重复/);
  rejected(b => { b.characters[1].aliases = [b.characters[0].name]; }, /称呼.*重复/);
  for (const aliases of [[" "], ["孩子", "孩子"]]) rejected(b => { b.characters[1].aliases = aliases; }, /schema 不合规/);
});
for (const [group, field] of [["characters", "appearance"], ["props", "description"], ["locations", "description"]] as const) {
  test(`${group} 固定描述长度边界、场次号及剧情词粗筛`, () => {
    for (const description of ["短", "静".repeat(161), " ".repeat(20) + "短"]) rejected(b => { Reflect.set(b[group][0], field, description); }, /固定描述.*12.*160/);
    for (const marker of ["S02", "s03", "第十二场", "第 2 场"]) rejected(b => { Reflect.set(b[group][0], field, `灰色布面与银色边框，${marker}中的固定造型。`); }, /固定描述.*场次号/);
    for (const verb of ["拿起", "走进", "放下", "决定"]) rejected(b => { Reflect.set(b[group][0], field, `灰色布面与银色边框，人物${verb}蓝色计时器。`); }, new RegExp(`固定描述.*剧情词.*${verb}`));
    for (const size of [12, 160]) {
      const bible = sample("bible"); Reflect.set(bible[group][0], field, "灰".repeat(size));
      assert.doesNotThrow(() => validateArtifact("bible", bible));
    }
  });
}
