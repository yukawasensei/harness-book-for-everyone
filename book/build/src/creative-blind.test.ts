import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadCreativeCases } from './creative/cases.js';
import { evaluateCreative } from './creative/evaluate.js';
import { writeBlindPackage, scanLeaks, anonymousText } from './creative/blind.js';
import { fixture, packageRoot } from './testing/fixtures.js';

test('生成相同排版的匿名包：整个 blind 目录无身份泄露、评分仅含适用维度', async () => {
  const f = fixture();
  try {
    const spec = loadCreativeCases(packageRoot)[0];
    const rows = await Promise.all(['single', 'harness'].map(arm => evaluateCreative(packageRoot, f.dir, spec, arm as 'single' | 'harness', { fake: true })));
    const key = writeBlindPackage(f.dir, [{ id: spec.id, genre: spec.genre, attempt: 1, records: rows }], 'seed-1');
    const blind = join(f.dir, 'blind');
    assert.deepEqual(readdirSync(blind).sort(), ['ratings.template.json', 'suspense-A.md', 'suspense-B.md']);
    for (const file of readdirSync(blind)) assert.deepEqual(scanLeaks(readFileSync(join(blind, file), 'utf8'), rows.map(r => r.model)), [], file);
    const a = readFileSync(join(blind, 'suspense-A.md'), 'utf8');
    const b = readFileSync(join(blind, 'suspense-B.md'), 'utf8');
    assert.equal(a, b); // 相同假产物不能通过排版识别组别
    assert.match(a, /故事[\s\S]*剧本[\s\S]*设定集[\s\S]*分镜/);
    const ratings = JSON.parse(readFileSync(join(blind, 'ratings.template.json'), 'utf8'));
    assert.deepEqual(Object.keys(ratings.cases[0].A.story.scores), ['appeal', 'structure']);
    assert.equal(ratings.cases[0].A.board.scores.filmability, null);
    assert.deepEqual(new Set([key.pairs[0].A.arm, key.pairs[0].B.arm]), new Set(['single', 'harness']));
    assert.deepEqual(writeBlindPackage(f.dir, [{ id: spec.id, genre: spec.genre, attempt: 1, records: rows }], 'seed-1'), key);
    rows[0].artifacts.story!.title = '木桌旁';
    const marked = writeBlindPackage(f.dir, [{ id: spec.id, genre: spec.genre, attempt: 1, records: rows }], 'seed-1');
    const side = marked.pairs[0].A.arm === 'single' ? 'A' : 'B';
    assert.match(readFileSync(join(blind, `suspense-${side}.md`), 'utf8'), /木桌旁/);
    const orders = Array.from({ length: 20 }, (_, n) => writeBlindPackage(f.dir, [{ id: spec.id, genre: spec.genre, attempt: 1, records: rows }], `seed-${n}`).pairs[0].A.arm);
    assert.equal(new Set(orders).size, 2);
    assert.ok(scanLeaks('write_draft propose_directions model_reference fake', []).length >= 4);
    const dirty = 'single harness qwen3.8:27b v1 v2 D1 D2 方向集 诊断 duration_ms stop_reason';
    assert.ok(scanLeaks(dirty, ['qwen3.8:27b']).length > 0);
    assert.deepEqual(scanLeaks(anonymousText(dirty, ['qwen3.8:27b']), ['qwen3.8:27b']), []);
  } finally { f.cleanup(); }
});
