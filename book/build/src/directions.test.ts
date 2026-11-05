import assert from "node:assert/strict";
import { test } from "node:test";
import { validateDirectionSet } from "./contracts/directions.js";
import { directions } from "./testing/directions.js";

test("方向集只接受 2–3 个完整、封闭且编号唯一的方向，拒绝重复冲突", () => {
  assert.doesNotThrow(() => validateDirectionSet(directions()));
  assert.doesNotThrow(() => validateDirectionSet({ options: directions().options.slice(0, 2) }));
  const invalid = [
    { options: [] }, { options: directions().options.slice(0, 1) },
    { options: [...directions().options, directions().options[0]] },
    { options: directions().options.map(o => ({ ...o, logline: "相同冲突" })) },
    { options: directions().options.map(o => ({ ...o, option_id: "D1" })) },
    { options: directions().options.map(o => { const copy = { ...o }; Reflect.deleteProperty(copy, "risk"); return copy; }) },
    { ...directions(), selected_option_id: "D2" },
    { options: directions().options.map(o => ({ ...o, title: " " })) },
    { options: directions().options.map(o => ({ ...o, extra: true })) },
  ];
  for (const value of invalid) assert.throws(() => validateDirectionSet(value), /方向.*[\u4e00-\u9fff]/);
});
