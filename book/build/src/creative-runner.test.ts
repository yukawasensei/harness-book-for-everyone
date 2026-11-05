import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { runCreative, parseCreativeEnv } from './creative/runner.js';
import { scanLeaks } from './creative/blind.js';
import { scoreRun } from './creative/score.js';
import { fixture, packageRoot } from './testing/fixtures.js';

test('多轮完整四题材保存独立配对，失败不丢弃，环境配置在运行前校验', async () => {
  assert.throws(() => parseCreativeEnv({ ARMS: 'single,single' }), /两个不同/);
  assert.throws(() => parseCreativeEnv({ REPEAT: '0' }), /正整数/);
  assert.throws(() => parseCreativeEnv({ ARMS: 'single,unknown' }), /组别/);
  const f = fixture();
  try {
    const result = await runCreative(packageRoot, { fake: true, arms: ['single', 'harness-no-directions'], repeat: 2, seed: 'runner-seed', singleText: 'qwen3.8:27b single v2 D1 非法原文' }, join(f.dir, 'run'));
    assert.equal(result.key.pairs.length, 8);
    assert.equal(readdirSync(join(result.dir, 'records')).length, 16);
    for (const file of readdirSync(join(result.dir, 'blind'))) assert.deepEqual(scanLeaks(readFileSync(join(result.dir, 'blind', file), 'utf8'), ['qwen3.8:27b']), []);
    const scored = scoreRun(result.dir);
    assert.equal(scored.arms.single.structure_failures, 8);
    assert.equal(scored.arms['harness-no-directions'].structure_failures, 0);
    assert.equal(scored.preferences.unrated, 8);
    assert.ok(readFileSync(join(result.dir, 'records/suspense-r01-single.json'), 'utf8').includes('非法原文'));
  } finally { f.cleanup(); }
});
