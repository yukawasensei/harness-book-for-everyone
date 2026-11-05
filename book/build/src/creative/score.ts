import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { STAGES, type Stage } from '../contracts/index.js';
import { SCORE_LABELS, STAGE_DIMENSIONS, type Dimension } from '../project/ratings.js';
import { sumUsage } from '../eval/usage.js';
import { ARMS, type Arm, type CreativeRecord } from './types.js';
import type { BlindKey } from './blind.js';

type Scores = Partial<Record<Dimension, number | null>>;
interface StageRating { scores: Scores; reason: string }
interface RatingRow {
  id: string; A: Record<Stage, StageRating>; B: Record<Stage, StageRating>;
  preference: 'A' | 'B' | '相同' | null; reason: string;
  constraints: { A: 'pass' | 'fail' | null; B: 'pass' | 'fail' | null; reason: string };
}
const read = (dir: string, file: string) => JSON.parse(readFileSync(join(dir, file), 'utf8'));
const filled = (value: unknown) => value !== null && value !== undefined;
const reason = (value: unknown) => { if (typeof value !== 'string' || !value.trim()) throw new Error('已评分项须填写理由并引用具体证据'); };
function validateRow(row: RatingRow) {
  if (!row || typeof row.id !== 'string') throw new Error('评分用例缺少 ID');
  for (const side of ['A', 'B'] as const) {
    if (!row[side] || typeof row[side] !== 'object' || Object.keys(row[side]).some(s => !STAGES.includes(s as Stage))) throw new Error('评分阶段不合法');
    for (const stage of STAGES) {
      const rating = row[side][stage];
      if (!rating?.scores || typeof rating.scores !== 'object' || Array.isArray(rating.scores)) throw new Error('缺少阶段评分对象');
      for (const [dimension, score] of Object.entries(rating.scores)) {
        if (!STAGE_DIMENSIONS[stage].includes(dimension as Dimension)) throw new Error('仅允许本阶段适用维度');
        if (filled(score)) {
          if (!Number.isInteger(score) || score! < 1 || score! > 5) throw new Error('分数须为 1–5 整数或 null');
          reason(rating.reason);
        }
      }
    }
  }
  if (filled(row.preference)) {
    if (!['A', 'B', '相同'].includes(row.preference!)) throw new Error('偏好须为 A/B/相同/null');
    reason(row.reason);
  }
  if (!row.constraints) throw new Error('缺少约束遵守观察字段');
  for (const side of ['A', 'B'] as const) if (filled(row.constraints[side])) {
    if (!['pass', 'fail'].includes(row.constraints[side]!)) throw new Error('约束观察须为 pass/fail/null');
    reason(row.constraints.reason);
  }
}
export function scoreRun(dir: string) {
  const key = read(dir, 'key.json') as BlindKey;
  if (key.protocol !== 'creative-paired-v1' || !Array.isArray(key.pairs) || !key.pairs.length) throw new Error('映射协议不合法');
  const ratings = read(dir, existsSync(join(dir, 'blind/ratings.json')) ? 'blind/ratings.json' : 'blind/ratings.template.json') as { cases: RatingRow[] };
  if (!Array.isArray(ratings.cases)) throw new Error('缺少人工评分 cases');
  const ids = key.pairs.map(p => p.id), ratingIds = ratings.cases.map(r => r.id);
  if (new Set(ids).size !== ids.length || new Set(ratingIds).size !== ratingIds.length || ratingIds.some(id => !ids.includes(id))) throw new Error('评分用例重复或不在映射中');
  ratings.cases.forEach(validateRow);
  const emptyArm = () => ({ records: [] as CreativeRecord[], values: Object.fromEntries(Object.keys(SCORE_LABELS).map(d => [d, [] as number[]])) as Record<Dimension, number[]>, constraints: { pass: 0, fail: 0, unrated: 0 } });
  const collected: Partial<Record<Arm, ReturnType<typeof emptyArm>>> = {};
  const preferences: Record<string, number> = { 相同: 0, unrated: 0 };
  const byGenre: Record<string, Record<string, number>> = {};
  const paired = key.pairs.map(pair => {
    if (pair.A.arm === pair.B.arm) throw new Error('配对组别重复');
    const row = ratings.cases.find(r => r.id === pair.id);
    const genre = byGenre[pair.genre] ??= { 相同: 0, unrated: 0 };
    for (const side of ['A', 'B'] as const) {
      const ref = pair[side];
      if (!ARMS.includes(ref.arm) || ref.record !== `records/${pair.id}-${ref.arm}.json` || !/^[a-z0-9-]+$/.test(pair.id)) throw new Error('映射记录路径或组别不合法');
      const record = read(dir, ref.record) as CreativeRecord;
      if (record.arm !== ref.arm || record.genre !== pair.genre) throw new Error('映射与记录身份不一致');
      const arm = collected[ref.arm] ??= emptyArm(); arm.records.push(record);
      preferences[ref.arm] ??= 0; genre[ref.arm] ??= 0;
      for (const stage of STAGES) for (const dimension of STAGE_DIMENSIONS[stage]) {
        const score = row?.[side][stage].scores[dimension];
        if (filled(score)) arm.values[dimension].push(score!);
      }
      arm.constraints[row?.constraints[side] ?? 'unrated']++;
    }
    const winner = !row?.preference ? null : row.preference === '相同' ? '相同' : pair[row.preference].arm;
    preferences[winner ?? 'unrated']++; genre[winner ?? 'unrated']++;
    return { id: pair.id, genre: pair.genre, attempt: pair.attempt, winner, reason: row?.reason ?? '' };
  });
  const arms = Object.fromEntries(Object.entries(collected).map(([arm, c]) => [arm, {
    dimensions: Object.fromEntries(Object.entries(c.values).map(([d, values]) => [d, { mean: values.length ? values.reduce((s, v) => s + v, 0) / values.length : null, n: values.length }])) as Record<Dimension, { mean: number | null; n: number }>,
    structure_failures: c.records.filter(r => !r.structure_pass).length, total: c.records.length, constraints: c.constraints,
    cost: { model_calls: c.records.reduce((s, r) => s + r.model_calls, 0), duration_ms: c.records.reduce((s, r) => s + r.duration_ms, 0),
      selection_ms: c.records.reduce((s, r) => s + r.selection.duration_ms, 0),
      tool_calls: c.records.reduce((s, r) => s + r.tool_calls, 0), rejected_calls: c.records.reduce((s, r) => s + r.rejected_calls, 0),
      usage: sumUsage(c.records.flatMap(r => r.usage ? [r.usage] : [])) ?? null, unknown_usage: c.records.filter(r => !r.usage).length },
  }])) as Record<Arm, { dimensions: Record<Dimension, { mean: number | null; n: number }>; structure_failures: number; total: number; constraints: { pass: number; fail: number; unrated: number }; cost: { model_calls: number; duration_ms: number; selection_ms: number; tool_calls: number; rejected_calls: number; usage: ReturnType<typeof sumUsage> | null; unknown_usage: number } }>;
  return { notice: '样本量小，仅供观察，不是排行榜。重复生成不是独立题材；未评分不当 0。',
    fake: Object.values(collected).some(c => c.records.some(r => r.fake)), arms, preferences, by_genre: byGenre, paired };
}
export function scoreMarkdown(result: ReturnType<typeof scoreRun>) {
  return [`# 配对盲评观察`, result.notice, result.fake ? '包含假模型：仅验证框架，token 为合成值，不代表创作质量。' : '人工评分不参与结构签收；估算费用按配置刊例，非账单。',
    ...Object.entries(result.arms).map(([arm, row]) => `## ${arm}\n\n` + Object.entries(row.dimensions).map(([d, v]) => `${SCORE_LABELS[d as Dimension]}：${v.mean ?? '未评分'}（n=${v.n}）`).join('\n\n')
      + `\n\n结构失败 ${row.structure_failures}/${row.total}；约束遵守 ${JSON.stringify(row.constraints)}\n\n`
      + `调用 ${row.cost.model_calls}；耗时 ${row.cost.duration_ms}ms（含自动选方向 ${row.cost.selection_ms}ms）；token ${row.cost.usage?.totalTokens ?? 'unknown'}；估算 USD ${row.cost.usage?.cost.total ?? 'unknown'}；usage 缺失 ${row.cost.unknown_usage}`),
    `偏好：${JSON.stringify(result.preferences)}`, `按题材配对胜负：${JSON.stringify(result.by_genre)}`, ...result.paired.map(p => `${p.id}：${p.winner ?? '未评分'}；${p.reason}`),
  ].join('\n\n') + '\n';
}
