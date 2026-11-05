import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { STAGES } from '../contracts/index.js';
import { SCORE_LABELS, SCORE_ANCHORS, STAGE_DIMENSIONS } from '../project/ratings.js';
import { renderCreative } from './render.js';
import type { Arm, CreativeRecord } from './types.js';
import { scrubSecrets } from '../agent/model.js';

export interface PairInput { id: string; genre: string; attempt: number; records: CreativeRecord[] }
export interface PairKey { id: string; genre: string; attempt: number; A: { arm: Arm; record: string }; B: { arm: Arm; record: string } }
export interface BlindKey { protocol: string; seed: string; pairs: PairKey[] }
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function patterns(models: string[]) {
  return [
    /single|harness(?:-no-directions|\+diagnosis)?/gi,
    /\bv\d+(?:\.\d+)*\b/gi, /\bD[1-3]\b/g,
    /方向集|方向编号|诊断|运行时长|模型名|版本号|来源版本/g,
    /duration_ms|stop_reason|assembly_template|model_calls|prompt_version/gi,
    /write_draft|write_scene(?:_shots)?|finalize_draft|propose_directions|read_upstream|read_version|submit_diagnosis|model_reference|\bfake\b/gi,
    /qwen[\w.:-]*|deepseek[\w.:-]*|ollama/gi,
    ...models.flatMap(m => [m, m.replace(/^fake:/, ''), m.split('/').at(-1)!]).filter(Boolean).map(m => new RegExp(escape(m), 'gi')),
  ];
}
export function scanLeaks(text: string, models: string[]) {
  return patterns(models).flatMap(p => text.match(p) ?? []);
}
export function anonymousText(text: string, models: string[]) {
  for (const p of patterns(models)) text = text.replace(p, '');
  return text;
}
export function ratingsTemplate(pairs: PairKey[]) {
  const stages = () => Object.fromEntries(STAGES.map(stage => [stage, { scores: Object.fromEntries(STAGE_DIMENSIONS[stage].map(d => [d, null])), reason: '' }]));
  return { instructions: '按锚点评分；填写分数或偏好必须写理由并引用场号、镜号或原文；未评留空。先保存人工评分，再打开私有映射。',
    dimensions: SCORE_LABELS, anchors: SCORE_ANCHORS,
    cases: pairs.map(p => ({ id: p.id, genre: p.genre, attempt: p.attempt, A: stages(), B: stages(), preference: null, reason: '', constraints: { A: null, B: null, reason: '' } })) };
}
export function writeBlindPackage(dir: string, pairs: PairInput[], seed: string): BlindKey {
  const key: BlindKey = { protocol: 'creative-paired-v1', seed, pairs: [] };
  const byPath = new Map<string, CreativeRecord>();
  for (const pair of pairs) {
    if (pair.records.length !== 2 || new Set(pair.records.map(r => r.arm)).size !== 2) throw new Error('盲评须恰好两个不同组');
    const records = [...pair.records].sort((a, b) => a.arm.localeCompare(b.arm));
    const swap = createHash('sha256').update(`${seed}:${pair.id}`).digest()[0] % 2;
    const order = swap ? records.reverse() : records;
    const links = order.map(r => {
      const record = `records/${pair.id}-${r.arm}.json`;
      byPath.set(record, r);
      return { arm: r.arm, record };
    });
    key.pairs.push({ id: pair.id, genre: pair.genre, attempt: pair.attempt, A: links[0], B: links[1] });
  }
  writeMappedBlind(join(dir, 'blind'), key, path => byPath.get(path)!);
  writeFileSync(join(dir, 'key.json'), JSON.stringify(key, null, 2) + '\n', { mode: 0o600 });
  return key;
}

/** 初次封包和重渲染共用同一写入路径；已有映射只由程序消费。 */
export function writeMappedBlind(blind: string, key: BlindKey, readRecord: (path: string) => CreativeRecord) {
  mkdirSync(blind, { recursive: true });
  const pairs = key.pairs.map(pair => ({ pair, A: readRecord(pair.A.record), B: readRecord(pair.B.record) }));
  const models = pairs.flatMap(p => [p.A, p.B].flatMap(r => [r.model, ...r.calls.map(c => c.model)]));
  for (const { pair, A, B } of pairs) {
    if (!/^[\w-]+$/.test(pair.id)) throw new Error('案例编号不合法');
    for (const [side, record] of [['A', A], ['B', B]] as const) {
      const text = scrubSecrets(anonymousText(renderCreative(record), models));
      if (scanLeaks(text, models).length) throw new Error('匿名包泄露扫描失败');
      writeFileSync(join(blind, `${pair.id}-${side}.md`), text);
    }
  }
  const template = JSON.stringify(ratingsTemplate(key.pairs), null, 2) + '\n';
  if (scanLeaks(template, models).length) throw new Error('评分模板泄露扫描失败');
  writeFileSync(join(blind, 'ratings.template.json'), template);
  return models;
}
