import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCreativeCases } from './creative/cases.js';
import { validateBrief } from './contracts/brief.js';
import { packageRoot } from './testing/fixtures.js';

test('创作集覆盖四题材，完整人工简报含视觉例外，拒绝建议来源和重复题材', () => {
  const cases = loadCreativeCases(packageRoot);
  assert.deepEqual(cases.map(c => c.genre), ['悬疑', '喜剧', '情感/日常', '科幻']);
  for (const c of cases) {
    validateBrief(c.brief);
    assert.ok(c.idea.length > 10);
    assert.ok(c.brief.visual_style!.exceptions!.length >= 1);
    assert.equal(c.brief.sources.visual_style!.exceptions, 'user');
    assert.ok(c.brief.max_characters && c.brief.max_locations);
  }
  const suggested = structuredClone(cases);
  suggested[0].brief.sources.theme = 'suggested';
  assert.throws(() => loadCreativeCases(packageRoot, suggested), /user/);
  const repeated = structuredClone(cases);
  repeated[1].genre = repeated[0].genre;
  assert.throws(() => loadCreativeCases(packageRoot, repeated), /题材/);
});
