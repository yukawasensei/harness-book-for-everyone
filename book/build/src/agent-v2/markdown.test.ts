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

const scriptFrontmatter = "---\nscene_id: S01\nheading: 外景·车站·夜\nsummary: 末班车到站\n---\n\n";

test("reports the source and fix for each invalid script dialogue format", () => {
  const boldLineMessage = "正文不能整行加粗。台词写成 **角色**：台词，场景信息写进 frontmatter 的 heading，强调句直接去掉加粗。";
  for (const [line, message] of [
    ["**沈默**（声音很轻）：……", "角色名后不能接括号说明。改为「**沈默**：（声音很轻）……」。"],
    ["**守墓老人**(画外，低声念经): 唵嘛呢叭咪吽……", "角色名后不能接括号说明。改为「**守墓老人**：(画外，低声念经)唵嘛呢叭咪吽……」。"],
    ["**外景·荒山墓穴入口·同一夜（续）**", boldLineMessage],
    ["**闪回：十年前**", boldLineMessage],
    ["**时间: 三天后**", boldLineMessage],
    ['**"都埋了。"**', boldLineMessage],
    ["**沈默** 等一下。", "对白须写成 **角色**：台词。"],
  ]) {
    assert.throws(() => parseScript(scriptFrontmatter + line, "S01"), {
      field: "lines", line: 7, message: `第 7 行「${line}」 ${message}`,
    });
  }

  assert.deepEqual(parseScript(scriptFrontmatter + [
    "**沈默**：（声音很轻）……", "**守墓老人**：(画外，低声念经)唵嘛呢叭咪吽……", "**沈默**：…………",
  ].join("\n"), "S01").lines, [
    { kind: "dialogue", character: "沈默", text: "（声音很轻）……" },
    { kind: "dialogue", character: "守墓老人", text: "(画外，低声念经)唵嘛呢叭咪吽……" },
    { kind: "dialogue", character: "沈默", text: "…………" },
  ]);
});

test("reports script dialogue errors together and bounds long excerpts and error lists", () => {
  const lines = [
    "**沈默**：…………",
    "  **沈默**（声音很轻）：……",
    "**外景·荒山墓穴入口·同一夜（续）**",
    "**沈默** " + "𠮷".repeat(33) + "不能出现在摘录里",
    "**第四处** 台词",
    "**第五处** 台词",
    "**第六处** 台词",
    "**第七处** 台词",
  ];
  const source = (scriptFrontmatter + lines.join("\n")).replaceAll("\n", "\r\n");
  assert.throws(() => parseScript(source, "S01"), (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.equal("field" in error && error.field, "lines");
    assert.equal("line" in error && error.line, 8);
    const { message } = error;
    assert.match(message, /第 8 行「\*\*沈默\*\*（声音很轻）：……」/);
    assert.match(message, /第 9 行「\*\*外景·荒山墓穴入口·同一夜（续）\*\*」/);
    assert.ok(message.includes(`第 10 行「**沈默** ${"𠮷".repeat(33)}…」`));
    assert.doesNotMatch(message, /不能出现在摘录里|第六处|第七处/);
    assert.match(message, /第 12 行「\*\*第五处\*\* 台词」.*另有 2 处/);
    return true;
  });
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
