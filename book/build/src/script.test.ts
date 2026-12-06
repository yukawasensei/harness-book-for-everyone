import assert from "node:assert/strict";
import { test } from "node:test";
import { validateScene } from "./contracts/index.js";
import { sample } from "./testing/fixtures.js";

const scene = () => sample("script").scenes[0];
test("单场拒绝空行、坏编号、dialogue 缺角色、action 带角色，不转换类型", () => {
  validateScene(scene());
  for (const bad of [
    { ...scene(), scene_id: "S1" }, { ...scene(), lines: [] },
    { ...scene(), heading: 123 },
    { ...scene(), lines: [{ kind: "dialogue", text: "等等" }] },
    { ...scene(), lines: [{ kind: "action", character: "程禾", text: "停下" }] },
  ]) assert.throws(() => validateScene(bad), /不合规|character/);
});
