import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCreativeCases } from './creative/cases.js';
import { evaluateCreative } from './creative/evaluate.js';
import { fixture, packageRoot } from './testing/fixtures.js';

test('同一简报的两组经假模型产出，保存实际上下文与完整成本；直出恰好一次', async () => {
  const f = fixture();
  try {
    const spec = loadCreativeCases(packageRoot)[0];
    const single = await evaluateCreative(packageRoot, f.dir, spec, 'single', { fake: true });
    const harness = await evaluateCreative(packageRoot, f.dir, spec, 'harness', { fake: true });
    assert.deepEqual(single.confirmed_input, harness.confirmed_input);
    for (const r of [single, harness]) {
      assert.equal(r.structure_pass, true, r.errors.join('\n'));
      assert.deepEqual(Object.keys(r.artifacts), ['story', 'script', 'bible', 'board']);
      assert.ok(r.duration_ms >= 0 && r.model_calls > 0 && r.usage!.totalTokens > 0);
      assert.equal(r.brief_version, 1);
      assert.ok(r.calls.every(c => c.input && c.output && c.stop_reason && c.duration_ms >= 0));
      assert.ok(r.calls.every(c => (c.model_config as { maxRetries: number }).maxRetries === 0));
      assert.ok(r.artifacts.board!.shots[0].final_prompt.includes('指示灯保留饱和红色'));
    }
    assert.equal(single.model_calls, 1);
    assert.equal(single.stop_reason, 'completed');
    assert.equal(harness.selection.strategy, 'D1');
    assert.equal(harness.selection.option_id, 'D1');
    assert.ok(harness.calls.some(c => c.stop_reason === 'directions_proposed'));
    assert.ok(harness.calls.some(c => c.rejected_calls > 0));
  } finally { f.cleanup(); }
});

test('非法直出保留原文、结构失败且不重试；模型未交稿也保留失败与成本', async () => {
  const f = fixture();
  try {
    const spec = loadCreativeCases(packageRoot)[0];
    const invalid = await evaluateCreative(packageRoot, f.dir, spec, 'single', { fake: true, singleText: '不合规的原始输出' });
    assert.equal(invalid.structure_pass, false);
    assert.equal(invalid.model_calls, 1);
    assert.equal(invalid.raw, '不合规的原始输出');
    assert.equal(invalid.stop_reason, 'structure_failure');
    const failed = await evaluateCreative(packageRoot, f.dir, spec, 'harness', { fake: true, turns: () => [{ text: '未交稿' }] });
    assert.equal(failed.structure_pass, false);
    assert.equal(failed.stop_reason, 'no_draft');
    assert.equal(failed.model_calls, 1);
    assert.ok(failed.usage && failed.errors.length);
  } finally { f.cleanup(); }
});

test('两种消融走真实跳过/诊断返工路径，默认不诊断；第三方选择记录结果', async () => {
  const f = fixture();
  try {
    const spec = loadCreativeCases(packageRoot)[0];
    const noDirections = await evaluateCreative(packageRoot, f.dir, spec, 'harness-no-directions', { fake: true });
    assert.equal(noDirections.structure_pass, true, noDirections.errors.join('\n'));
    assert.equal(noDirections.selection.strategy, 'skip');
    assert.ok(!noDirections.calls.some(c => c.purpose === 'directions' || c.purpose === 'diagnosis'));
    const diagnosis = await evaluateCreative(packageRoot, f.dir, spec, 'harness+diagnosis', { fake: true });
    assert.equal(diagnosis.structure_pass, true, diagnosis.errors.join('\n'));
    assert.equal(diagnosis.calls.filter(c => c.purpose === 'diagnosis').length, 4);
    assert.equal(diagnosis.calls.filter(c => c.purpose === 'revision').length, 4);
    assert.ok(diagnosis.calls.filter(c => c.purpose === 'diagnosis').every(c => c.tools.length === 3));
    const chosen = await evaluateCreative(packageRoot, f.dir, spec, 'harness', { fake: true, strategy: 'third-party', selectorModel: { provider: 'deepseek', id: 'deepseek-flash' } });
    assert.equal(chosen.structure_pass, true, chosen.errors.join('\n'));
    assert.equal(chosen.selection.strategy, 'third-party');
    assert.equal(chosen.selection.option_id, 'D2');
    assert.equal(chosen.calls.filter(c => c.purpose === 'selection').length, 1);
    assert.ok(chosen.selection.result);
    const invalid = await evaluateCreative(packageRoot, f.dir, spec, 'harness', { fake: true, strategy: 'third-party' });
    assert.equal(invalid.structure_pass, false);
    assert.match(invalid.errors.join(''), /selectorModel/);
  } finally { f.cleanup(); }
});

test('直出不得借历史兼容契约漏交镜头意图；记录原文而不补齐', async () => {
  const { fakeArtifacts } = await import('./creative/fake.js');
  const spec = loadCreativeCases(packageRoot)[0], a = fakeArtifacts(spec);
  delete a.board.shots[0].purpose;
  const f = fixture();
  try {
    const result = await evaluateCreative(packageRoot, f.dir, spec, 'single', { fake: true, singleText: JSON.stringify(a) });
    assert.equal(result.structure_pass, false);
    assert.equal(result.model_calls, 1);
    assert.match(result.errors.join(''), /purpose/);
  } finally { f.cleanup(); }
});
