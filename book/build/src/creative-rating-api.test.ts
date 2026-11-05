import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, symlinkSync, rmSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createLocalServer } from './server/index.js';
import type { RatingRow } from './creative/rating-schema.js';
import { STAGES } from './contracts/index.js';
import { STAGE_DIMENSIONS } from './project/ratings.js';

function template(): { cases: RatingRow[] } {
  const stages = () => Object.fromEntries(STAGES.map(s => [s, { scores: Object.fromEntries(STAGE_DIMENSIONS[s].map(d => [d, null])), reason: '' }])) as RatingRow['A'];
  return { cases: [{ id: 'suspense', genre: '悬疑', attempt: 1, A: stages(), B: stages(), preference: null, reason: '', constraints: { A: null, B: null, reason: '' } }] };
}
async function setup() {
  const root = mkdtempSync(join(process.cwd(), '.rate-test-'));
  const run = 'example-model/2026-11-05T02-53-29-131Z-example';
  const dir = join(root, 'evals/creative/runs', run), blind = join(dir, 'blind');
  mkdirSync(blind, { recursive: true });
  writeFileSync(join(blind, 'ratings.template.json'), JSON.stringify(template()));
  for (const side of ['A', 'B']) writeFileSync(join(blind, `suspense-${side}.md`), `# 作品\n\n## 故事\n\n${side} 原文`);
  // Private data are directories: any attempt to read them as files fails the request.
  for (const name of ['key.json', 'run.json', 'records']) mkdirSync(join(dir, name));
  const app = createLocalServer({ root, hosting: { mode: 'local' } });
  const base = await app.listen(0), path = `/api/creative-runs/${encodeURIComponent(run)}`;
  const get = (path: string) => fetch(base + path);
  const put = (value: unknown) => fetch(base + path + '/ratings', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(value) });
  return { root, dir, blind, run, path, get, put, cleanup: async () => { await app.close(); rmSync(root, { recursive: true, force: true }); } };
}
test('盲评 API 只列出匿名内容，部分评分原子保存且优先读取 ratings.json', async () => {
  const f = await setup();
  try {
    const list = await f.get('/api/creative-runs');
    assert.equal(list.status, 200);
    const runs = await list.json();
    assert.equal(runs.length, 1); assert.equal(runs[0].path, f.run);
    assert.equal(runs[0].caseCount, 1); assert.equal(runs[0].progress.total, 19);
    assert.equal(runs[0].progress.completed, 0); assert.ok(runs[0].time);
    const response = await f.get(f.path + '/blind'); assert.equal(response.status, 200);
    const data = await response.json();
    assert.match(data.cases[0].A, /A 原文/); assert.equal(data.ratings.cases[0].preference, null);
    const input = template();
    input.cases[0].A.story.scores.appeal = 4;
    input.cases[0].A.story.reason = '故事开场：警铃提前响起';
    assert.equal((await f.put(input)).status, 200);
    assert.equal(JSON.parse(readFileSync(join(f.blind, 'ratings.json'), 'utf8')).cases[0].A.story.scores.appeal, 4);
    const saved = await (await f.get(f.path + '/blind')).json();
    assert.equal(saved.ratings.cases[0].A.story.scores.appeal, 4);
    assert.equal((await (await f.get('/api/creative-runs')).json())[0].progress.completed, 1);
    assert.equal(readdirSync(f.blind).filter(n => n.includes('.tmp')).length, 0);
  } finally { await f.cleanup(); }
});
test('盲评 API 的评分校验返回 422 中文，失败不覆盖文件', async () => {
  const f = await setup();
  try {
    assert.equal((await f.put(template())).status, 200);
    const before = readFileSync(join(f.blind, 'ratings.json'), 'utf8');
    for (const change of [
      (v: ReturnType<typeof template>) => { v.cases[0].A.story.scores.appeal = 3; },
      (v: ReturnType<typeof template>) => { v.cases[0].A.story.scores.appeal = 6; },
      (v: ReturnType<typeof template>) => { v.cases[0].id = 'unknown'; },
      (v: ReturnType<typeof template>) => { v.cases.push(v.cases[0]); },
    ]) {
      const input = template(); change(input);
      const r = await f.put(input); assert.equal(r.status, 422);
      assert.match((await r.json()).error, /[\u4e00-\u9fff]/);
      assert.equal(readFileSync(join(f.blind, 'ratings.json'), 'utf8'), before);
    }
    assert.equal((await f.put({ cases: [null] })).status, 422);
  } finally { await f.cleanup(); }
});
test('盲评 API 拒绝越界路径、私有文件入口及符号链接', async () => {
  const f = await setup();
  try {
    for (const run of ['../outside', '/etc', 'C:\\outside', 'example/../../outside', '.', 'example//bad', 'example\\bad', 'example/%2e%2e']) {
      const r = await f.get(`/api/creative-runs/${encodeURIComponent(run)}/blind`);
      assert.ok([400, 403, 404].includes(r.status), `${run}: ${r.status}`);
    }
    for (const suffix of ['/key.json', '/run.json', '/records', '/blind/key.json', '/blind/../key.json']) {
      assert.equal((await f.get(f.path + suffix)).status, 404);
    }
    const outside = join(f.root, 'outside'); mkdirSync(outside);
    symlinkSync(outside, join(f.root, 'evals/creative/runs', 'escaped'));
    assert.ok([403, 404].includes((await f.get('/api/creative-runs/escaped/blind')).status));
    rmSync(join(f.blind, 'suspense-A.md'));
    writeFileSync(join(outside, 'private.md'), 'private must never be returned');
    symlinkSync(join(outside, 'private.md'), join(f.blind, 'suspense-A.md'));
    assert.ok([403, 404].includes((await f.get(f.path + '/blind')).status));
    rmSync(join(f.blind, 'ratings.template.json'));
    symlinkSync(join(outside, 'private.md'), join(f.blind, 'ratings.template.json'));
    assert.ok([403, 404].includes((await f.put(template())).status));
  } finally { await f.cleanup(); }
});

test('盲评根目录、blind 目录及已存在评分文件的符号链接均被拒绝', async () => {
  for (const target of ['root', 'blind', 'ratings']) {
    const f = await setup();
    try {
      if (target === 'ratings') {
        const original = join(f.root, 'protected.json'); writeFileSync(original, JSON.stringify(template()));
        symlinkSync(original, join(f.blind, 'ratings.json'));
        assert.equal((await f.put(template())).status, 403);
        assert.equal((await f.get(f.path + '/blind')).status, 403);
        assert.equal(readFileSync(original, 'utf8'), JSON.stringify(template()));
      } else {
        const path = target === 'root' ? join(f.root, 'evals/creative/runs') : f.blind;
        rmSync(path, { recursive: true });
        const outside = join(f.root, 'outside'); mkdirSync(outside);
        symlinkSync(outside, path);
        assert.equal((await f.get(f.path + '/blind')).status, 403);
      }
    } finally { await f.cleanup(); }
  }
});
test('托管模式不能访问本地盲评数据', async () => {
  const f = await setup();
  let app: ReturnType<typeof createLocalServer> | undefined;
  try {
    app = createLocalServer({ root: f.root, hosting: { mode: 'hosted', origin: 'https://example.org', tokens: { reader: 'fixture-reader-token-at-least-24' } } });
    const base = await app.listen(0);
    assert.equal((await fetch(base + '/api/creative-runs', { headers: { Authorization: 'Bearer fixture-reader-token-at-least-24' } })).status, 403);
  } finally { await app?.close(); await f.cleanup(); }
});
