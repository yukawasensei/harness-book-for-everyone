import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadCreativeCases } from './creative/cases.js';
import { evaluateCreative } from './creative/evaluate.js';
import { writeBlindPackage } from './creative/blind.js';
import { scoreRun } from './creative/score.js';
import { fixture, packageRoot } from './testing/fixtures.js';

test('揭盲只计算已填分，理由必填，保留空均值，偏好/题材胜负/结构与成本分列', async () => {
  const f = fixture();
  try {
    const spec = loadCreativeCases(packageRoot)[0];
    const records = await Promise.all(['single', 'harness'].map(arm => evaluateCreative(packageRoot, f.dir, spec, arm as 'single' | 'harness', { fake: true })));
    mkdirSync(join(f.dir, 'records'));
    for (const r of records) writeFileSync(join(f.dir, 'records', `${spec.id}-${r.arm}.json`), JSON.stringify(r));
    const key = writeBlindPackage(f.dir, [{ id: spec.id, genre: spec.genre, attempt: 1, records }], 'score-seed');
    const ratings = JSON.parse(readFileSync(join(f.dir, 'blind/ratings.template.json'), 'utf8'));
    const file = join(f.dir, 'blind/ratings.json');
    writeFileSync(file, JSON.stringify(ratings));
    const empty = scoreRun(f.dir);
    assert.equal(empty.arms.single.dimensions.appeal.mean, null);
    assert.equal(empty.preferences.unrated, 1);
    const row = ratings.cases[0];
    row.A.story.scores.appeal = 4; row.A.story.scores.structure = 2; row.A.story.reason = '首拍冲突清楚，转折证据不足';
    row.B.story.scores.appeal = 2; row.B.story.reason = '首拍目标含混';
    row.preference = 'A'; row.reason = '选择的可见动作更清楚';
    writeFileSync(file, JSON.stringify(ratings));
    const partial = scoreRun(f.dir);
    const aArm = key.pairs[0].A.arm, bArm = key.pairs[0].B.arm;
    assert.equal(partial.arms[aArm].dimensions.appeal.mean, 4);
    assert.equal(partial.arms[bArm].dimensions.appeal.mean, 2);
    assert.equal(partial.arms[aArm].dimensions.structure.mean, 2);
    assert.equal(partial.arms[bArm].dimensions.structure.mean, null);
    assert.equal(partial.preferences[aArm], 1);
    assert.equal(partial.by_genre['悬疑'][aArm], 1);
    assert.equal(partial.arms.single.cost.model_calls, 1);
    assert.equal(partial.arms.single.structure_failures, 0);
    assert.equal(partial.arms.harness.cost.usage!.totalTokens, records[1].usage!.totalTokens);
    assert.match(partial.notice, /样本量小，仅供观察，不是排行榜/);
    row.reason = ''; writeFileSync(file, JSON.stringify(ratings));
    assert.throws(() => scoreRun(f.dir), /理由/);
    row.reason = '有依据'; row.A.story.scores.appeal = 0; writeFileSync(file, JSON.stringify(ratings));
    assert.throws(() => scoreRun(f.dir), /1–5/);
    row.A.story.scores.appeal = 4; row.A.bible.scores.appeal = 5; writeFileSync(file, JSON.stringify(ratings));
    assert.throws(() => scoreRun(f.dir), /适用/);
  } finally { f.cleanup(); }
});
