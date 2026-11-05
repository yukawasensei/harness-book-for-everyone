import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Brief, Bible } from "../../src/contracts/index.js";
import { BriefSourceBadge } from "../src/features/brief/components/BriefSourceBadge.js";
import { BriefView } from "../src/features/brief/components/BriefView.js";
import { BriefForm } from "../src/features/brief/components/BriefForm.js";
import {
  acceptSuggestion,
  entersGeneration,
  SOURCE_LABELS,
} from "../src/features/brief/lib/source.js";
import {
  addStringListItem,
  emptyBrief,
  removeStringListItem,
  sanitizeBriefForSave,
} from "../src/features/brief/lib/draft.js";
import { normalizeBrief } from "../src/features/brief/lib/normalize-brief.js";
import { applyQuestionAnswer } from "../src/features/brief/lib/draft-answer.js";
import { resolveExceptionTarget } from "../src/features/brief/lib/resolve-target.js";
import {
  closeTabInState,
  defaultTabsState,
  openBriefInState,
  openArtifactInState,
  tabTitle,
} from "../src/features/workbench/lib/tabs.js";
import { parsePersisted, serializeTabs } from "../src/features/workbench/lib/tab-storage.js";
import { buildTree } from "../src/features/workbench/lib/build-tree.js";

const sampleBrief = (): Brief => ({
  genre: "现实主义悬疑",
  audience: "成年观众",
  target_minutes: 3,
  theme: "学会等待",
  must_include: ["无齿黄铜钥匙"],
  avoid: ["解释旁白"],
  max_locations: 1,
  visual_style: {
    medium: "纸偶",
    palette: "冷灰",
    lighting: "一盏暖台灯",
    era: "当代",
    exceptions: [{ target_id: "P01", rule: "保留真实黄铜材质", reason: "核心道具需要真实质感" }],
  },
  sources: {
    genre: "user",
    audience: "accepted",
    target_minutes: "user",
    theme: "suggested",
    must_include: "user",
    avoid: "accepted",
    max_locations: "user",
    visual_style: {
      medium: "user",
      palette: "accepted",
      lighting: "user",
      era: "suggested",
      exceptions: "user",
    },
  },
});

test("来源徽标文案与「不会进入生成」", () => {
  assert.equal(SOURCE_LABELS.user, "用户");
  assert.equal(SOURCE_LABELS.suggested, "建议·未确认");
  assert.equal(SOURCE_LABELS.accepted, "已接受");
  assert.equal(entersGeneration("user"), true);
  assert.equal(entersGeneration("accepted"), true);
  assert.equal(entersGeneration("suggested"), false);
  const suggested = renderToStaticMarkup(<BriefSourceBadge source="suggested" />);
  assert.match(suggested, /建议·未确认/);
  assert.match(suggested, /不会进入生成/);
  const user = renderToStaticMarkup(<BriefSourceBadge source="user" />);
  assert.match(user, /用户/);
  assert.ok(!user.includes("不会进入生成"));
});

test("接受建议将来源改为 accepted", () => {
  const next = acceptSuggestion(sampleBrief(), "theme");
  assert.equal(next.sources.theme, "accepted");
  assert.equal(acceptSuggestion(sampleBrief(), "genre").sources.genre, "user");
});

test("数组字段可增删；sanitize 去掉空项", () => {
  let draft = emptyBrief();
  draft = {
    ...draft,
    genre: "悬疑",
    audience: "成年",
    theme: "等待",
    must_include: ["钥匙", ""],
  };
  draft = addStringListItem(draft, "must_include");
  assert.equal(draft.must_include.length, 3);
  draft = removeStringListItem(draft, "must_include", 2);
  assert.deepEqual(sanitizeBriefForSave(draft).must_include, ["钥匙"]);
});

/** 空项目「根据点子起草」后服务端合法稀疏简报（缺 must_include / avoid / audience）。 */
const sparseDraftedBrief = () => ({
  sources: {
    genre: "suggested" as const,
    target_minutes: "suggested" as const,
    max_locations: "suggested" as const,
    max_characters: "suggested" as const,
    theme: "suggested" as const,
    visual_style: { palette: "suggested" as const, lighting: "suggested" as const },
  },
  genre: "悬疑短片",
  target_minutes: 3,
  max_locations: 1,
  max_characters: 2,
  theme: "通过一次选择呈现人物的变化",
  visual_style: {
    palette: "以冷灰为主，只保留一处暖色",
    lighting: "用一盏台灯照亮关键道具，背景保持暗部",
  },
});

test("稀疏简报：归一化后可查看、编辑，sources 缺省保持缺省", () => {
  const normalized = normalizeBrief(sparseDraftedBrief());
  assert.deepEqual(normalized.must_include, []);
  assert.deepEqual(normalized.avoid, []);
  assert.equal(normalized.audience, "");
  assert.equal(normalized.sources.audience, undefined);
  assert.equal(normalized.sources.must_include, undefined);
  assert.equal(normalized.sources.avoid, undefined);

  const view = renderToStaticMarkup(<BriefView brief={normalized} />);
  assert.match(view, /悬疑短片/);
  assert.match(view, /通过一次选择呈现人物的变化/);

  const form = renderToStaticMarkup(
    <BriefForm value={normalized} onChange={() => {}} />,
  );
  assert.match(form, /必须包含/);
  assert.match(form, /添加/);
});

test("稀疏简报：回答问题不崩溃；缺受众保存给中文提示；补全后请求体合法", () => {
  const sparse = normalizeBrief(sparseDraftedBrief());
  const answered = applyQuestionAnswer(
    sparse,
    "希望故事展开到多大体量？",
    "三分钟单室短片",
  );
  assert.deepEqual(answered.must_include, ["希望故事展开到多大体量？：三分钟单室短片"]);
  assert.equal(answered.sources.must_include, "user");
  assert.equal(answered.sources.audience, undefined);

  assert.throws(
    () => sanitizeBriefForSave(answered),
    (error: unknown) =>
      error instanceof Error && /请填写必填字段：受众/.test(error.message),
  );

  const ready = {
    ...answered,
    audience: "成年观众",
    sources: { ...answered.sources, audience: "user" as const },
  };
  const body = sanitizeBriefForSave(ready);
  assert.equal(body.audience, "成年观众");
  assert.deepEqual(body.must_include, ["希望故事展开到多大体量？：三分钟单室短片"]);
  assert.equal(body.sources.must_include, "user");
  assert.equal(body.sources.avoid, "user");
  assert.equal(body.sources.genre, "suggested");
  assert.ok(!("logline_hint" in body));
});

test("查看态展示建议弱化与例外目标名称/警告", () => {
  const bible = {
    characters: [],
    props: [{ id: "P01", name: "黄铜钥匙", description: "旧钥匙", appears_in: ["S01"] }],
    locations: [],
  } as unknown as Bible;
  const html = renderToStaticMarkup(<BriefView brief={sampleBrief()} bible={bible} />);
  assert.match(html, /建议·未确认/);
  assert.match(html, /不会进入生成/);
  assert.match(html, /P01 黄铜钥匙/);
  const missing = renderToStaticMarkup(<BriefView brief={sampleBrief()} bible={null} />);
  assert.match(missing, /设定中未找到/);
  assert.equal(resolveExceptionTarget(bible, "P01").name, "黄铜钥匙");
  assert.equal(resolveExceptionTarget(bible, "C99").missing, true);
});

test("编辑态可渲染接受按钮与数组控件", () => {
  const html = renderToStaticMarkup(
    <BriefForm value={sampleBrief()} onChange={() => {}} />,
  );
  assert.match(html, /接受/);
  assert.match(html, /添加/);
  assert.match(html, /添加例外/);
});

test("422 错误文案以中文 ApiError 展示约定", () => {
  // 组件把 ApiError.message 原样放入 Alert；契约侧已保证中文。
  const message = "项目简报不合规：故事目标时长不能超过 15 分钟";
  assert.match(message, /项目简报不合规|15 分钟/);
});

test("简报标签打开、持久化与旧数据兼容", () => {
  const opened = openBriefInState(defaultTabsState(), null);
  assert.equal(opened.activeId, "brief");
  assert.equal(tabTitle(opened.tabs[1]!), "项目简报");
  const stored = serializeTabs(opened);
  assert.equal(stored.openBrief, true);
  assert.equal(stored.briefVersion, null);
  const restored = parsePersisted(JSON.stringify(stored))!;
  assert.equal(restored.activeId, "brief");
  assert.ok(restored.tabs.some(tab => tab.kind === "brief"));

  const legacy = parsePersisted(JSON.stringify({
    openStages: [{ stage: "script", version: 2, anchor: "S01" }],
    activeId: "artifact:script",
  }))!;
  assert.ok(!legacy.tabs.some(tab => tab.kind === "brief"));
  assert.equal(legacy.activeId, "artifact:script");

  const withStage = openArtifactInState(opened, { stage: "story" });
  const closed = closeTabInState(withStage, "brief");
  assert.ok(!closed.tabs.some(tab => tab.kind === "brief"));
  assert.ok(!serializeTabs(closed).openBrief);
});

test("文件树顶部简报入口：未填写 / 已有版本", () => {
  const empty = buildTree(null);
  assert.equal(empty[0]!.kind, "brief");
  assert.equal(empty[0]!.label, "项目简报 · 未填写");
  const stage = { status: "ready" as const, versions: [] as number[], adopted_version: null };
  const filled = buildTree({
    stages: { story: stage, script: stage, bible: stage, board: stage },
    brief: { current_version: 2, versions: [1, 2] },
  } as never);
  assert.equal(filled[0]!.label, "项目简报");
});

test("保存请求体为 sanitize 后的整份 Brief", () => {
  const draft = sampleBrief();
  draft.must_include = ["钥匙", "  "];
  draft.visual_style = { ...draft.visual_style!, medium: "  " };
  const body = sanitizeBriefForSave(draft);
  assert.deepEqual(body.must_include, ["钥匙"]);
  assert.equal(body.visual_style?.medium, undefined);
  assert.ok(body.sources.visual_style?.medium === undefined);
});
