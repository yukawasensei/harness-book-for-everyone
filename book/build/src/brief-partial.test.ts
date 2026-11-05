import assert from "node:assert/strict";
import { test } from "node:test";
import { briefCompleteness, validateBrief, type StoredBrief } from "./contracts/brief.js";
import { briefInput } from "./contracts/brief-input.js";
import { mergeBriefSuggestion } from "./contracts/brief-draft.js";
import { assembleBoard, boardInput } from "./contracts/board.js";
import { briefDependencyChanged } from "./project/provenance.js";
import { brief } from "./testing/brief.js";
import { sample } from "./testing/fixtures.js";

test("完整度列出原必填字段；建议值也算已填写，明确空数组不算缺失", () => {
  assert.deepEqual(briefCompleteness(null), ["类型", "受众", "目标时长", "主题", "必须包含", "避免"]);
  assert.deepEqual(briefCompleteness({ sources: {} }), briefCompleteness(null));
  assert.deepEqual(briefCompleteness(brief()), []);
  assert.deepEqual(briefCompleteness({ genre: "悬疑", must_include: [], avoid: [],
    sources: { genre: "suggested", must_include: "user", avoid: "accepted" } }), ["受众", "目标时长", "主题"]);
});

test("稀疏简报保留字段级校验与中文错误", () => {
  for (const [key, value, error] of [
    ["target_minutes", 16, /15 分钟/], ["target_minutes", 0, /目标时长/],
    ["target_minutes", "3", /字段类型/], ["genre", " ", /文本长度/],
    ["genre", "字".repeat(501), /文本长度/], ["must_include", [42], /字段类型/],
    ["max_locations", 1.5, /正整数/], ["max_characters", -1, /正整数/],
  ] as const) assert.throws(() => validateBrief({ [key]: value, sources: { [key]: "accepted" } }), error);
  assert.throws(() => validateBrief({ genre: "悬疑", sources: { genre: "model" } }), /来源/);
  assert.throws(() => validateBrief({ extra: "未知", sources: {} }), /未知字段/);
  assert.throws(() => validateBrief({ visual_style: { exceptions: [{ target_id: "C00", rule: "规则", reason: "原因" }] },
    sources: { visual_style: { exceptions: "user" } } }), /例外目标编号/);
});

test("稀疏混合来源只投影已确认字段，再起草不会覆盖用户或已接受的值", () => {
  const current: StoredBrief = { genre: "悬疑", theme: "等待", visual_style: { palette: "冷灰" },
    sources: { genre: "user", theme: "suggested", visual_style: { palette: "accepted" } } };
  assert.deepEqual(briefInput(current), { genre: "悬疑", visual_style: { palette: "冷灰" } });
  const merged = mergeBriefSuggestion(current, { genre: "喜剧", theme: "抉择", audience: "成年", visual_style: { palette: "暖黄", medium: "纸偶" } });
  assert.deepEqual(merged, { genre: "悬疑", theme: "抉择", audience: "成年", visual_style: { palette: "冷灰", medium: "纸偶" },
    sources: { genre: "user", theme: "suggested", audience: "suggested", visual_style: { palette: "accepted", medium: "suggested" } } });
  assert.deepEqual(briefInput(merged), briefInput(current));
  assert.equal(briefDependencyChanged("story", { brief: 1 }, { current: merged, read: () => current }), false);
  assert.equal(briefDependencyChanged("board", { brief: 1 }, { current: merged, read: () => current }), false);
  assert.equal(briefDependencyChanged("story", { brief: 1 }, { current: { sources: {} }, read: () => current }), true);
});

test("缺省视觉字段不影响分镜拼装；仅注入已确认风格", () => {
  const input = boardInput(sample("board")), script = sample("script"), bible = sample("bible");
  const plain: StoredBrief = { genre: "悬疑", sources: { genre: "user" } };
  assert.deepEqual(assembleBoard(input, script, bible, plain), assembleBoard(input, script, bible));
  const styled: StoredBrief = { visual_style: { palette: "冷灰", medium: "纸偶" },
    sources: { visual_style: { palette: "accepted", medium: "suggested" } } };
  const board = assembleBoard(input, script, bible, styled);
  assert.match(board.shots[0].final_prompt, /色彩：冷灰/);
  assert.ok(!board.shots[0].final_prompt.includes("纸偶"));
});
