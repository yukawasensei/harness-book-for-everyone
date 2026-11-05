import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCreativeCases } from './creative/cases.js';
import { evaluateCreative } from './creative/evaluate.js';
import { fakeArtifacts } from './creative/fake.js';
import { renderCreative } from './creative/render.js';
import { fixture, packageRoot } from './testing/fixtures.js';

const headings = (text: string) => text.split('\n').filter(line => /^#{1,3} /.test(line));

test('可解析但结构失败的作品与通过作品共用栏目，派生提示词重拼且私有记录不变', async () => {
  const f = fixture(), spec = loadCreativeCases(packageRoot)[0];
  try {
    const a = fakeArtifacts(spec);
    a.board.shots[0].final_prompt = '模型手写派生值';
    a.board.shots[0].injected_ids = ['P99'];
    const failed = await evaluateCreative(packageRoot, f.dir, spec, 'single', { fake: true, singleText: JSON.stringify(a) });
    const passed = await evaluateCreative(packageRoot, f.dir, spec, 'harness', { fake: true });
    assert.equal(failed.structure_pass, false);
    assert.equal(passed.structure_pass, true);
    const before = JSON.stringify(failed);
    const rendered = renderCreative(failed);
    assert.deepEqual(headings(rendered), headings(renderCreative(passed)));
    assert.equal(rendered, renderCreative(passed));
    assert.doesNotMatch(rendered, /模型手写派生值|P99|结构失败/);
    assert.match(rendered, /\[镜头\].*\n\[场景\].*\n\[角色\]/);
    assert.equal(JSON.stringify(failed), before);
    passed.artifacts.board!.shots[0].final_prompt = '另一组手写派生值';
    assert.equal(renderCreative(passed), rendered);
  } finally { f.cleanup(); }
});

test('不可解析、顶层缺工序或部分工序残稿统一占位并安全围起原文附录', async () => {
  const f = fixture(), spec = loadCreativeCases(packageRoot)[0];
  try {
    const record = await evaluateCreative(packageRoot, f.dir, spec, 'single', { fake: true, singleText: '```\n原文' });
    for (const raw of ['```\n原文', 'null', '[]', '{"story":{}}']) {
      const single = renderCreative({ ...record, raw });
      const harness = renderCreative({ ...record, raw, arm: 'harness', artifacts: { story: fakeArtifacts(spec).story } });
      assert.equal(single, harness);
      assert.match(single, /内容无法解析/);
      assert.deepEqual(headings(single), ['# 作品', '## 内容无法解析', '## 原文附录']);
      assert.ok(single.includes(raw));
    }
    assert.match(renderCreative(record), /````text\n```\n原文\n````/);
  } finally { f.cleanup(); }
});

test('四工序主体对象存在时即使嵌套字段缺失或引用无效也尽力用统一栏目渲染', async () => {
  const f = fixture(), spec = loadCreativeCases(packageRoot)[0];
  try {
    const record = await evaluateCreative(packageRoot, f.dir, spec, 'single', { fake: true, singleText: '{}' });
    const raw = JSON.stringify({ story: {}, script: { scenes: [{ lines: null }] }, bible: {},
      board: { shots: [{ shot_id: 'S01-01', location_id: 'L99', character_ids: ['C99'], action: '停下', camera: '固定' }] } });
    const text = renderCreative({ ...record, raw });
    assert.match(text, /## 故事[\s\S]*## 剧本[\s\S]*## 设定集[\s\S]*## 分镜/);
    assert.match(text, /### 完整提示词/);
    assert.match(text, /L99/);
    assert.doesNotMatch(text, /undefined|内容无法解析|结构失败/);
    assert.equal(text, renderCreative({ ...record, raw, arm: 'harness' }));
  } finally { f.cleanup(); }
});

test('缺少 shot_part 时两组同样用动作与运镜重拼，未标注说话人原样呈现', async () => {
  const f = fixture(), spec = loadCreativeCases(packageRoot)[0];
  try {
    const a = fakeArtifacts(spec);
    delete (a.board.shots[0] as { shot_part?: string }).shot_part;
    a.board.shots[0].dialogue = '未标注：请等等。';
    const record = await evaluateCreative(packageRoot, f.dir, spec, 'single', { fake: true, singleText: JSON.stringify(a) });
    assert.equal(record.structure_pass, false);
    const text = renderCreative(record);
    assert.match(text, /未标注：请等等。/);
    assert.match(text, /\[镜头\] 闻栩停在桌边核对记录。\n固定平视机位/);
    assert.doesNotMatch(text, /undefined|结构失败/);
    assert.equal(renderCreative({ ...record, arm: 'harness' }), text);
  } finally { f.cleanup(); }
});
