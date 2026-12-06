import assert from "node:assert/strict";
import { test } from "node:test";
import {
  detectDomainKind,
  parseBibleEntryMarkdown,
  parseBoardSceneMarkdown,
  parseCompiledBoardMarkdown,
  parseScriptSceneMarkdown,
  parseStoryMarkdown,
} from "@/features/artifacts";
import {
  closeTab,
  EMPTY_FILE_TABS,
  focusTab,
  formatTabLabels,
  openTab,
  renameTabPath,
  setTabMode,
} from "@/features/workbench/lib/file-tabs";
import {
  openFileTab,
  resetOpenFileTabStore,
  subscribeOpenFileTab,
} from "@/features/workbench/lib/open-file-tab";

test("标签开关、邻近激活、模式切换、重命名与重名消歧", () => {
  let state = openTab(EMPTY_FILE_TABS, { path: "story.md" });
  state = openTab(state, { path: "script/S01.md", mode: "edit" });
  state = openTab(state, { path: "board/S01.md", mode: "preview" });
  assert.equal(state.activePath, "board/S01.md");

  const labels = formatTabLabels(state.tabs.map(t => t.path));
  assert.equal(labels.get("story.md"), "story.md");
  assert.equal(labels.get("script/S01.md"), "script/S01.md");
  assert.equal(labels.get("board/S01.md"), "board/S01.md");

  state = focusTab(state, "script/S01.md");
  state = setTabMode(state, "script/S01.md", "diff", { base: "run:r1:before", target: "workspace" });
  assert.equal(state.tabs[1]!.mode, "diff");
  assert.equal(state.tabs[1]!.diffBase, "run:r1:before");

  state = renameTabPath(state, "script/S01.md", "script/S02.md");
  assert.equal(state.activePath, "script/S02.md");

  state = closeTab(state, "script/S02.md");
  assert.equal(state.activePath, "board/S01.md");
  state = closeTab(state, "board/S01.md");
  assert.equal(state.activePath, "story.md");
  state = closeTab(state, "story.md");
  assert.equal(state.activePath, null);
});

test("openFileTab 支持挂载前排队与按项目隔离派发", () => {
  resetOpenFileTabStore();
  openFileTab({ projectId: "p1", path: "story.md", mode: "diff", base: "run:r1:before", target: "run:r1:after" });
  openFileTab({ projectId: "p2", path: "brief.md", mode: "preview" });

  const receivedP1: string[] = [];
  const unsub1 = subscribeOpenFileTab("p1", req => receivedP1.push(`${req.path}:${req.mode}`));
  assert.deepEqual(receivedP1, ["story.md:diff"]);

  openFileTab({ projectId: "p1", path: "script/S01.md", mode: "preview" });
  assert.deepEqual(receivedP1, ["story.md:diff", "script/S01.md:preview"]);

  unsub1();
  resetOpenFileTabStore();
});

test("领域 Markdown 解析器识别并解析 story/script/bible/board/compiled", () => {
  assert.equal(detectDomainKind("story.md"), "story");
  assert.equal(detectDomainKind("script/S01.md"), "script");
  assert.equal(detectDomainKind("bible/C01.md"), "bible");
  assert.equal(detectDomainKind("board/S01.md"), "board-scene");
  assert.equal(detectDomainKind("board/compiled/storyboard.md"), "board-compiled");
  assert.equal(detectDomainKind("brief.md"), "markdown");

  const story = parseStoryMarkdown(`---
title: 夜车
logline: 末班车停在站台
genre: 悬疑
audience: 青年
target_minutes: 3
tone: 克制
---
## 起
到站。
## 承
等候。
## 转
停电。
## 合
天亮。`);
  assert.equal(story?.title, "夜车");
  assert.equal(story?.beats.length, 4);

  const script = parseScriptSceneMarkdown(`---
scene_id: S01
heading: 外景·车站·夜
summary: 等末班车
---
车灯照亮站牌。

**林宁**：等一下。`, "S01");
  assert.equal(script?.lines.length, 2);
  assert.equal(script?.lines[1]?.kind, "dialogue");

  const char = parseBibleEntryMarkdown(`---
id: C01
name: 林宁
appears_in: [S01, S02]
role: 主角
personality: 冷静
---
深蓝色大衣，短发。`, "C01");
  assert.equal(char?.kind, "character");
  assert.deepEqual(char?.entry.appears_in, ["S01", "S02"]);

  const boardSource = `---
scene_id: S01
---
## S01-01
- 地点：L01
- 角色：C01
- 道具：[]
- 景别：中景
- 镜头意图：交代等车
- 机位：平视固定
- 时长：5
- 动作：林宁抬头。
- 镜头描述：林宁望向远处的车灯。`;
  const boardScene = parseBoardSceneMarkdown(boardSource, "S01");
  assert.equal(boardScene?.shots[0]?.shot_id, "S01-01");
  assert.equal(parseBoardSceneMarkdown(boardSource, "S02"), null);
  assert.equal(parseBoardSceneMarkdown(boardSource + "\n- 景别：全景", "S01"), null);
  assert.equal(parseBoardSceneMarkdown(boardSource + "\n- 错误字段：测试", "S01"), null);

  const compiled = parseCompiledBoardMarkdown(`# 夜车 · 分镜板

## S01-01

中景 · 平视固定 · 5 秒

镜头意图：交代等车

动作：林宁抬头。

### 完整提示词

[镜头] 林宁望向远处的车灯。
[场景] 车站：空旷旧站台。`);
  assert.equal(compiled?.title, "夜车");
  assert.equal(compiled?.board.shots[0]?.shot_part, "林宁望向远处的车灯。");
});
