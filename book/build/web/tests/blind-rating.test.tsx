import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ratingProgress } from '../../src/creative/rating-progress.js';
import { STAGES } from '../../src/contracts/index.js';
import { STAGE_DIMENSIONS } from '../../src/project/ratings.js';
import type { RatingRow } from '../../src/creative/rating-schema.js';
import { updateScore, updateStageReason, missingReasons, scoreCommand, saveLabel, acknowledged } from '../src/features/rating/lib/model.js';
import { markdownBlocks } from '../src/features/rating/lib/markdown.js';
import { BlindMarkdown } from '../src/features/rating/components/BlindMarkdown.js';
const row = (): RatingRow => {
  const stages = () => Object.fromEntries(STAGES.map(s => [s, { scores: Object.fromEntries(STAGE_DIMENSIONS[s].map(d => [d, null])), reason: '' }])) as RatingRow['A'];
  return { id: 'suspense', A: stages(), B: stages(), preference: null, reason: '', constraints: { A: null, B: null, reason: '' } };
};
test('评分纯函数不变更原件，完成度只计有证据的已评项，理由错误定位到工序', () => {
  const before = row(); const scored = updateScore(before, 'A', 'story', 'appeal', 4);
  assert.equal(before.A.story.scores.appeal, null);
  assert.deepEqual(missingReasons(scored), ['A-story']);
  assert.deepEqual(ratingProgress([scored]), { completed: 0, total: 19 });
  const reasoned = updateStageReason(scored, 'A', 'story', '故事开头的警铃引发冲突');
  assert.deepEqual(missingReasons(reasoned), []);
  assert.equal(ratingProgress([reasoned]).completed, 1);
  assert.equal(updateScore(reasoned, 'A', 'story', 'appeal', 4).A.story.scores.appeal, null);
  reasoned.constraints.A = 'fail'; reasoned.preference = '相同';
  assert.deepEqual(missingReasons(reasoned), ['constraints', 'preference']);
});
test('保存状态只确认本次提交的快照，期间新编辑仍未保存；命令仅指向运行目录', () => {
  assert.equal(acknowledged('old', 'new'), false);
  assert.equal(acknowledged('new', 'new'), true);
  assert.equal(saveLabel('saving', ''), '保存中');
  assert.equal(saveLabel('error', '已评分项须填写理由'), '保存失败（已评分项须填写理由）');
  assert.equal(scoreCommand('model/run'), 'npm run eval:creative:score -- evals/creative/runs/model/run');
});
test('Markdown 只给真实工序标题设置锚点，HTML 和外链资源均不能执行或加载', () => {
  const text = '# 作品\n\n## 故事\n\n**原文**\n\n```text\n## 剧本\n```\n\n## 剧本\n\n<img src=x onerror=alert(1)>\n\n![图](https://example.org/pixel)\n\n[链接](javascript:alert(1))\n\n## 设定集\n\n## 分镜\n';
  assert.deepEqual(markdownBlocks(text).flatMap(b => b.stage ? [b.stage] : []), STAGES);
  const html = renderToStaticMarkup(<BlindMarkdown markdown={text} side="A" />);
  assert.match(html, /<strong\b[^>]*>原文<\/strong>/);
  assert.match(html, /id="A-story"/);
  assert.equal((html.match(/id="A-script"/g) ?? []).length, 1);
  assert.ok(!html.includes('<img')); assert.ok(!html.includes('href='));
  assert.match(html, /&lt;img/);
});

test('自动保存请求串行执行，等待中的多个快照只保存最新一次', async () => {
  const { createSaveQueue } = await import('../src/features/rating/lib/save-queue.js');
  const sent: string[] = []; const releases: (() => void)[] = [];
  const save = createSaveQueue(async value => { sent.push(value); await new Promise<void>(resolve => releases.push(resolve)); });
  const first = save('first'); save('second'); const final = save('latest');
  assert.deepEqual(sent, ['first']);
  releases.shift()!();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(sent, ['first', 'latest']);
  releases.shift()!(); await Promise.all([first, final]);
  const next = save('after'); assert.deepEqual(sent, ['first', 'latest', 'after']);
  releases.shift()!(); await next;
});
