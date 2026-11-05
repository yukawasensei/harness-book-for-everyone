import { STAGES, type Stage } from '../contracts/index.js';
import { STAGE_DIMENSIONS, type Dimension } from '../project/ratings.js';

type Scores = Partial<Record<Dimension, number | null>>;
export interface StageRating { scores: Scores; reason: string }
export interface RatingRow {
  id: string; genre?: string; attempt?: number; A: Record<Stage, StageRating>; B: Record<Stage, StageRating>;
  preference: 'A' | 'B' | '相同' | null; reason: string;
  constraints: { A: 'pass' | 'fail' | null; B: 'pass' | 'fail' | null; reason: string };
}
const filled = (value: unknown) => value !== null && value !== undefined;
const reason = (value: unknown) => { if (typeof value !== 'string' || !value.trim()) throw new Error('已评分项须填写理由并引用具体证据'); };
export function validateRow(row: RatingRow) {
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
