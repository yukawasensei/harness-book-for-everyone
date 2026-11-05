import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadCreativeCases } from './creative/cases.js';
import { evaluateCreative } from './creative/evaluate.js';
import { writeBlindPackage, scanLeaks } from './creative/blind.js';
import { fixture, packageRoot } from './testing/fixtures.js';

test('render CLI 沿用已有映射和种子、不联网、留档旧包、保存评分并扫描全部文件', async () => {
  const f = fixture(), spec = loadCreativeCases(packageRoot)[0];
  try {
    const records = await Promise.all((['single', 'harness'] as const).map(arm => evaluateCreative(packageRoot, f.dir, spec, arm, { fake: true })));
    mkdirSync(join(f.dir, 'records'));
    for (const record of records) writeFileSync(join(f.dir, `records/${spec.id}-${record.arm}.json`), JSON.stringify(record));
    const key = writeBlindPackage(f.dir, [{ id: spec.id, genre: spec.genre, attempt: 1, records }], 'fixed-seed');
    // 故意反转已保存映射，重渲染不得按种子重新随机。
    [key.pairs[0].A, key.pairs[0].B] = [key.pairs[0].B, key.pairs[0].A];
    writeFileSync(join(f.dir, 'key.json'), JSON.stringify(key));
    const digest = (file: string) => createHash('sha256').update(readFileSync(join(f.dir, file))).digest('hex');
    const privateFiles = ['key.json', ...readdirSync(join(f.dir, 'records')).map(n => `records/${n}`)];
    const before = privateFiles.map(digest);
    writeFileSync(join(f.dir, 'blind/suspense-A.md'), '旧版 A');
    const ratings = readFileSync(join(f.dir, 'blind/ratings.template.json'), 'utf8');
    writeFileSync(join(f.dir, 'blind/ratings.json'), ratings);
    const denyNetwork = join(f.dir, 'deny-network.mjs');
    writeFileSync(denyNetwork, 'globalThis.fetch = () => { throw new Error("NETWORK_FORBIDDEN"); };');
    const run = () => spawnSync('npm', ['run', 'eval:creative:render', '--', f.dir], {
      cwd: packageRoot, encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: `--import=${denyNetwork}` }, timeout: 20_000,
    });
    let result = run();
    assert.equal(result.status, 0, result.stderr + result.stdout);
    assert.equal(readFileSync(join(f.dir, 'blind.prev/suspense-A.md'), 'utf8'), '旧版 A');
    assert.equal(readFileSync(join(f.dir, 'blind/ratings.json'), 'utf8'), ratings);
    assert.deepEqual(privateFiles.map(digest), before);
    const report = JSON.parse(readFileSync(join(f.dir, 'leak-scan.json'), 'utf8'));
    assert.equal(report.files, 4);
    assert.deepEqual(report.hits, []);
    for (const file of readdirSync(join(f.dir, 'blind'))) assert.deepEqual(scanLeaks(readFileSync(join(f.dir, 'blind', file), 'utf8'), records.map(r => r.model)), []);
    // 将某份私有作品改成无法解析，确认显示位置严格使用旧映射。
    const side = key.pairs[0].A.arm === 'single' ? 'A' : 'B';
    const path = join(f.dir, 'records/suspense-single.json');
    writeFileSync(path, JSON.stringify({ ...records[0], artifacts: {}, raw: '无法解析的内容' }));
    result = run();
    assert.equal(result.status, 0, result.stderr + result.stdout);
    assert.match(readFileSync(join(f.dir, `blind/suspense-${side}.md`), 'utf8'), /内容无法解析/);
    assert.ok(readdirSync(f.dir).includes('blind.prev.2'));
    // 已有评分的身份泄露须阻止替换，并保留原目录。
    writeFileSync(join(f.dir, 'blind/ratings.json'), 'harness ollama/qwen3.8:27b');
    result = run();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /泄露扫描失败/);
    assert.equal(readFileSync(join(f.dir, 'blind/ratings.json'), 'utf8'), 'harness ollama/qwen3.8:27b');
  } finally { f.cleanup(); }
});
