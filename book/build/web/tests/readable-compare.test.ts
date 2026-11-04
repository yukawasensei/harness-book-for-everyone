import assert from "node:assert/strict";
import { test } from "node:test";
import { sample } from "../../src/testing/fixtures.js";
import { renderBoardMarkdown } from "../../src/contracts/board-export.js";
import { storyTextGroups, scriptTextGroups, bibleTextGroups, boardTextGroups } from "../src/features/artifacts/lib/readable-text.js";
import { diffTextGroups, inlineDiffLines } from "../src/features/artifacts/lib/readable-diff.js";
import { diffTextLines } from "../src/lib/json-diff.js";

test("故事转成片名、冲突、类型、受众、时长、四幕和基调，不重复幕名前缀", () => {
  const story = sample("story");
  story.beats = ["起：开门", "承:发现", "改变", "告别"];
  const [group] = storyTextGroups(story);
  assert.deepEqual(group.lines, [
    `片名：${story.title}`, `一句话冲突：${story.logline}`, `类型：${story.genre}`,
    `受众：${story.audience}`, `目标时长：${story.target_minutes} 分钟`,
    "起：开门", "承:发现", "转：改变", "合：告别", `基调：${story.tone}`,
  ]);
});

test("剧本只改 S02 对白时，S01/S03 归为未变化，保留中文标题、概要、动作和说话人", () => {
  const before = sample("script");
  const after = structuredClone(before);
  after.scenes[1].lines.push({ kind: "dialogue", character: "陆岑", text: "明天再来。" });
  const groups = scriptTextGroups(after);
  assert.equal(groups[1].lines[0], `S02 · ${after.scenes[1].heading}`);
  assert.equal(groups[1].lines[1], `概要：${after.scenes[1].summary}`);
  assert.ok(groups[1].lines.some(line => line.startsWith("（动作）")));
  const result = diffTextGroups(scriptTextGroups(before), groups);
  assert.deepEqual(result.changed.map(group => group.id), ["S02"]);
  assert.deepEqual(result.unchanged.map(group => group.id), ["S01", "S03"]);
  assert.ok(result.changed[0].lines.some(line => line.kind === "add" && line.text === "陆岑：明天再来。"));
});

test("设定集按角色、道具、场景分组，覆盖固定描述、出场、别名、定位和性格", () => {
  const bible = sample("bible");
  bible.characters[0].aliases = ["小禾"];
  const groups = bibleTextGroups(bible);
  assert.deepEqual([...new Set(groups.map(group => group.category))], ["角色", "道具", "场景"]);
  assert.ok(groups[0].lines.includes(`C01 ${bible.characters[0].name}`));
  assert.ok(groups[0].lines.includes(`固定外观：${bible.characters[0].appearance}`));
  assert.ok(groups[0].lines.includes(`出场场次：${bible.characters[0].appears_in.join("、")}`));
  const after = structuredClone(bible);
  after.characters[0].personality += "，谨慎";
  const result = diffTextGroups(groups, bibleTextGroups(after));
  assert.deepEqual(result.changed.map(group => group.id), ["C01"]);
  assert.ok(result.changed[0].lines.some(line => line.kind === "add" && line.text.endsWith("，谨慎")));
  assert.ok(groups[0].lines.includes("别名：小禾"));
});

test("分镜复用 Markdown 导出正文并按场分组；版本头不算正文变化，围栏内假标题不切组", () => {
  const before = sample("board");
  before.shots[0].final_prompt += "\n## S99-01\n```\n原文";
  const after = structuredClone(before);
  after.shots.find(shot => shot.scene_id === "S02")!.camera = "缓慢拉远";
  const info = { title: "测试片名", basedOn: { story: 1, script: 1, bible: 1 } };
  const groups = boardTextGroups(renderBoardMarkdown(before, 1, info));
  assert.deepEqual(groups.map(group => group.id), ["S01", "S02", "S03"]);
  assert.ok(groups[0].lines.includes("## S99-01"));
  assert.ok(groups[0].lines.includes("```"));
  assert.equal(diffTextGroups(groups, boardTextGroups(renderBoardMarkdown(before, 2, info))).changed.length, 0);
  const result = diffTextGroups(groups, boardTextGroups(renderBoardMarkdown(after, 2, info)));
  assert.deepEqual(result.changed.map(group => group.id), ["S02"]);
  assert.ok(result.changed[0].lines.some(line => line.kind === "add" && line.text === "缓慢拉远"));
});

test("条目增删、标题改名和顺序改变均保留为变化", () => {
  const entry = (id: string) => ({ id, label: id, lines: [id] });
  const result = diffTextGroups([entry("C01"), entry("C02")], [entry("C02"), entry("C03")]);
  assert.ok(result.changed.some(group => group.id === "C01" && group.lines.every(line => line.kind === "remove")));
  assert.ok(result.changed.some(group => group.id === "C03" && group.lines.every(line => line.kind === "add")));
  const reordered = diffTextGroups([entry("C01"), entry("C02")], [entry("C02"), entry("C01")]);
  assert.ok(reordered.changed.length > 0);
  const renamed = diffTextGroups([entry("C01")], [{ ...entry("C01"), lines: ["C01 新名字"] }]);
  assert.deepEqual(renamed.changed.map(group => group.id), ["C01"]);
});

test("中文行内只高亮变更字符，独立新增/删除保留整行，空白和换行可还原", () => {
  const lines = inlineDiffLines(diffTextLines("陆岑：明天再来。\n\n保留\n", "陆岑：今晚再来。\n\n保留\n新增\n"));
  assert.equal(lines.find(line => line.kind === "remove")!.parts.filter(part => part.changed).map(part => part.text).join(""), "明天");
  assert.equal(lines.find(line => line.kind === "add")!.parts.filter(part => part.changed).map(part => part.text).join(""), "今晚");
  for (const line of lines) assert.equal(line.parts.map(part => part.text).join(""), line.text);
  assert.ok(lines.some(line => line.kind === "equal" && line.text === ""));
  assert.deepEqual(lines.at(-1)!.parts, [{ text: "新增", changed: true }]);
  assert.deepEqual(diffTextLines("", ""), []);
  assert.ok(inlineDiffLines(diffTextLines("全删\n", "")).every(line => line.parts[0].changed));
});
