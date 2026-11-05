import assert from "node:assert/strict";
import { test } from "node:test";
import { Value } from "typebox/value";
import { BriefSchema, validateBrief } from "./contracts/index.js";

import { brief } from "./testing/brief.js";

test("稀疏简报允许混合来源与空字段集，值和来源仍须一一对应", () => {
  assert.doesNotThrow(() => validateBrief({ sources: {} }));
  assert.doesNotThrow(() => validateBrief({
    genre: "悬疑", theme: "等待", must_include: ["保留悬念"],
    sources: { genre: "suggested", theme: "accepted", must_include: "user" },
  }));
  for (const value of [
    { genre: "悬疑", sources: {} },
    { sources: { genre: "user" } },
    { visual_style: { palette: "冷灰" }, sources: {} },
    { visual_style: {}, sources: { visual_style: { medium: "accepted" } } },
  ]) assert.throws(() => validateBrief(value), /一一对应/);
});

test("简报契约封闭；每个值必须有合法来源，时长与例外编号在边界校验", () => {
  assert.equal(Value.Check(BriefSchema, brief()), true);
  assert.doesNotThrow(() => validateBrief(brief()));
  for (const [patch, message] of [
    [{ target_minutes: 16 }, /故事目标时长不能超过 15 分钟/],
    [{ visual_style: { exceptions: [{ target_id: "S01", rule: "例外", reason: "原因" }] } }, /例外.*编号/],
    [{ sources: { ...brief().sources, genre: "model" } }, /来源/],
    [{ sources: { ...brief().sources, audience: undefined } }, /来源/],
    [{ max_locations: 1.5 }, /制作规模/],
    [{ extra: "未知字段" }, /简报/],
  ] as const) assert.throws(() => validateBrief({ ...brief(), ...patch }), message);
});
