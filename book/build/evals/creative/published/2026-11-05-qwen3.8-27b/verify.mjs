import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { relative, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('./', import.meta.url);
const read = file => readFileSync(new URL(file, root));
const json = file => JSON.parse(read(file));
const pairs = json('unblinding.json').pairs;
const stats = json('structure-and-cost.json');
const scores = json('scores-summary.json').judges;
const stages = ['story', 'script', 'bible', 'board'];
const hashes = json('SHA256SUMS.json');
const allFiles = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile())
  .map(entry => relative(fileURLToPath(root), join(entry.parentPath, entry.name)).split(sep).join('/'));
assert.deepEqual(allFiles.sort(), [...Object.keys(hashes), 'SHA256SUMS.json'].sort());
let bytes = read('SHA256SUMS.json').length;
for (const [file, hash] of Object.entries(hashes)) {
  const content = read(file);
  assert.equal(createHash('sha256').update(content).digest('hex'), hash, file);
  bytes += content.length;
}
assert.ok(bytes < 1_000_000, '公开包必须小于 1 MB');
assert.equal(pairs.length, 4);
assert.equal(stats.records.length, 8);
for (const arm of ['single', 'harness']) {
  const rows = stats.records.filter(row => row.arm === arm);
  assert.equal(rows.length, 4);
  assert.equal(rows.filter(row => row.structure_pass).length, stats.arms[arm].structure_pass);
  for (const field of ['model_calls', 'tool_calls', 'rejected_calls', 'duration_ms', 'selection_ms'])
    assert.equal(rows.reduce((sum, row) => sum + row[field], 0), stats.arms[arm][field]);
  assert.equal(rows.reduce((sum, row) => sum + row.usage.totalTokens, 0), stats.arms[arm].totalTokens);
}
for (const item of stats.blind_lengths) {
  const pair = pairs.find(pair => pair.id === item.id);
  for (const side of ['A', 'B'])
    assert.equal([...read(`blind/${pair.id}-${side}.md`).toString()].length, item.characters[pair[side]]);
  assert.equal(item.harness_to_single, item.characters.harness / item.characters.single);
}
for (const [judge, summary] of Object.entries(scores)) {
  const ratings = json(`ratings-${judge.replace('_', '-')}.json`).cases;
  const values = { single: {}, harness: {} }, preferences = { single: 0, harness: 0 }, paired = [];
  assert.deepEqual(ratings.map(row => row.id), pairs.map(pair => pair.id));
  for (const row of ratings) {
    const pair = pairs.find(pair => pair.id === row.id);
    const winner = row.preference === 'A' || row.preference === 'B' ? pair[row.preference] : row.preference;
    preferences[winner] = (preferences[winner] ?? 0) + 1;
    paired.push({ id: row.id, preference: row.preference, winner });
    for (const side of ['A', 'B']) for (const stage of stages)
      for (const [dimension, score] of Object.entries(row[side][stage].scores)) {
        if (score === null) continue;
        assert.ok(Number.isInteger(score) && score >= 1 && score <= 5);
        assert.ok(row[side][stage].reason.trim());
        (values[pair[side]][dimension] ??= []).push(score);
      }
  }
  assert.deepEqual(preferences, summary.preferences);
  assert.deepEqual(paired, summary.paired);
  for (const [arm, dimensions] of Object.entries(values)) for (const [dimension, values] of Object.entries(dimensions))
    assert.deepEqual({ mean: values.reduce((a, b) => a + b, 0) / values.length, n: values.length }, summary.arms[arm][dimension]);
}
const orders = json('judge-a-orders.json').orders;
const merged = json('ratings-judge-a.json').cases;
assert.equal(orders.filter(order => order.valid).length, 6);
for (const row of merged) {
  const valid = orders.filter(order => order.id === row.id && order.valid);
  assert.ok(valid.length === 1 || valid.length === 2);
  assert.equal(row.preference, valid.every(order => order.preference === valid[0].preference) ? valid[0].preference : '相同');
  for (const side of ['A', 'B']) for (const stage of stages)
    for (const [dimension, score] of Object.entries(row[side][stage].scores)) {
      const values = valid.map(order => order[side][stage][dimension]).filter(value => value != null);
      assert.equal(score, values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null);
    }
}
for (const item of json('defect-excerpts.json').cases) {
  const blind = read(item.blind_file).toString();
  const shot = item.excerpts.find(excerpt => excerpt.json_pointer.startsWith('/artifacts/board/')).value;
  const scene = item.excerpts.find(excerpt => excerpt.json_pointer.startsWith('/artifacts/script/')).value;
  assert.ok(blind.includes(shot.action));
  assert.ok(blind.includes(shot.shot_part));
  assert.ok(blind.includes(shot.final_prompt.replaceAll('\\n', '\n')));
  for (const line of scene.lines) assert.ok(blind.includes(line.text));
}
console.log(`核对通过：${allFiles.length} 个文件，${bytes} 字节；8 份正文、资源汇总、两位模型评分、双顺序合并、长度与两处缺陷原文一致。`);
