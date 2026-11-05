import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeBriefSuggestion, validateBriefSuggestion } from "./contracts/brief-draft.js";
import { briefInput } from "./contracts/brief-input.js";
import { brief } from "./testing/brief.js";

test("起草合并保留 user/accepted，替换 suggested 并填入缺失字段，逐个保护视觉字段", () => {
  const original = brief(), before = structuredClone(original);
  const result = mergeBriefSuggestion(original, {
    genre: "喜剧", audience: "儿童", theme: "主动告别", max_characters: 2,
    visual_style: { medium: "水彩", palette: "暖黄", era: "近未来" },
  });
  assert.equal(result.genre, "现实主义悬疑");
  assert.equal(result.audience, "成年观众");
  assert.equal(result.theme, "主动告别");
  assert.equal(result.max_characters, 2);
  assert.equal(result.sources.max_characters, "suggested");
  assert.equal(result.sources.theme, "suggested");
  assert.equal(result.visual_style?.medium, "纸偶");
  assert.equal(result.visual_style?.palette, "冷灰");
  assert.equal(result.visual_style?.era, "近未来");
  assert.equal(result.sources.visual_style?.era, "suggested");
  assert.deepEqual(original, before);
});

test("全新简报允许缺必填字段；所有值均 suggested，下游固定输入为空", () => {
  const result = mergeBriefSuggestion(null, { genre: "悬疑", visual_style: { lighting: "用一盏暖台灯照亮桌面" } });
  assert.deepEqual(result, { genre: "悬疑", visual_style: { lighting: "用一盏暖台灯照亮桌面" },
    sources: { genre: "suggested", visual_style: { lighting: "suggested" } } });
  assert.deepEqual(briefInput(result), {});
});

test("起草问题契约：0–3 条、每题 2–4 项且推荐下标有效；拒绝来源与未知字段", () => {
  const question = { question: "最后揭开钥匙来历吗？", options: ["保留悬念", "揭开来历"], recommended_index: 0 };
  for (const count of [0, 1, 3]) assert.doesNotThrow(() => validateBriefSuggestion({ genre: "悬疑", questions: Array(count).fill(question) }));
  assert.doesNotThrow(() => validateBriefSuggestion({ questions: [{ ...question, options: ["甲", "乙", "丙", "丁"], recommended_index: 3 }] }));
  for (const input of [
    { questions: Array(4).fill(question) }, { questions: [{ ...question, options: ["一个"] }] },
    { questions: [{ ...question, options: ["1", "2", "3", "4", "5"] }] },
    ...[-1, 2, 0.5].map(recommended_index => ({ questions: [{ ...question, recommended_index }] })),
    { questions: [{ ...question, question: " " }] }, { questions: [{ ...question, answer: "甲" }] },
    { questions: [], sources: { genre: "user" } }, { questions: [], target_minutes: 16 }, { genre: "悬疑" },
  ]) assert.throws(() => validateBriefSuggestion(input), /简报建议|推荐/);
});
