import assert from "node:assert/strict";
import { test } from "node:test";
import { parseBoardScene, parseDocument, parseScript, parseStory } from "./markdown.js";

test("reads story beats and script actions and dialogue from the Markdown body", () => {
  const story = parseStory("\uFEFF---\r\ntitle: 夜车\r\ntarget_minutes: 3\r\n---\r\n## 起\r\n到站。\r\n\r\n## 承\r\n等候。\r\n## 转\r\n车停了。\r\n## 合\r\n天亮了。");
  assert.deepEqual(story, { title: "夜车", target_minutes: 3, beats: ["到站。", "等候。", "车停了。", "天亮了。"] });
  const script = parseScript("---\nscene_id: S01\nheading: 外景·车站·夜\nsummary: 末班车到站\n---\n车灯亮起。\n\n**林宁**：车来了。\n**方同**: 等一下。", "S01");
  assert.deepEqual(script.lines, [
    { kind: "action", text: "车灯亮起。" },
    { kind: "dialogue", character: "林宁", text: "车来了。" },
    { kind: "dialogue", character: "方同", text: "等一下。" },
  ]);
});

const boardDocument = `---
scene_id: S01
---

## S01-01
- 地点：L01
- 角色：C01、C02
- 道具：[]
- 景别：中景
- 镜头意图：交代末班车到站
- 机位：平视固定
- 时长：8
- 动作：林宁抬头。
- 对白：林宁：车来了。
  方同：等一下。
- 镜头描述：林宁抬头，背景车灯缓缓扫过整面墙。`;

test("reads each board shot ID only from its Markdown heading", () => {
  const twoShots = boardDocument + "\n\n## S01-02\n" + boardDocument.split("## S01-01\n")[1];
  const scene = parseBoardScene(twoShots, "S01");
  assert.deepEqual(scene.shots[0], {
    shot_id: "S01-01", scene_id: "S01", location_id: "L01", character_ids: ["C01", "C02"], prop_ids: [],
    shot_size: "中景", purpose: "交代末班车到站", camera: "平视固定", duration_s: 8,
    action: "林宁抬头。", dialogue: "林宁：车来了。\n方同：等一下。", shot_part: "林宁抬头，背景车灯缓缓扫过整面墙。",
  });
  assert.equal(scene.shots[1].shot_id, "S01-02");
  assert.throws(() => parseBoardScene(boardDocument + "\n- 景别：全景", "S01"), { shot: "S01-01", field: "shot_size" });
  assert.throws(() => parseBoardScene(boardDocument.replace("scene_id: S01", "scene_id: S01\nshots: []"), "S01"), { field: "shots" });
});

test("rejects malformed front matter and reports a missing story section", () => {
  assert.throws(() => parseDocument("---\ntitle: first\ntitle: second\n---\n正文"), { field: "front-matter" });
  assert.throws(() => parseDocument("---\ntitle: 夜车\n---continued\n正文"), { field: "front-matter" });
  assert.throws(() => parseStory("---\ntitle: 夜车\n---\n## 起\n到站。"), /承/);
});
