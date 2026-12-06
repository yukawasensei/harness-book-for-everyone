import assert from "node:assert/strict";
import { test } from "node:test";
import { validateRating } from "./project/ratings.js";

test("评分拒绝非法维度或越界，保留合法评分与说明", () => {
  assert.deepEqual(validateRating("story", { scores: { appeal: 4 }, note: "看得懂" }), {
    scores: { appeal: 4 }, note: "看得懂",
  });
  assert.throws(() => validateRating("story", { scores: { appeal: 6 }, note: "" }));
  assert.throws(() => validateRating("story", { scores: { filmability: 4 }, note: "" }));
});
