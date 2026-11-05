import type { Stage } from '../../../../../src/contracts/index.js';
import type { Dimension } from '../../../../../src/project/ratings.js';
import type { RatingRow } from '../../../../../src/creative/rating-schema.js';
export { ratingProgress } from '../../../../../src/creative/rating-progress.js';
export type { RatingRow };
export type Side = 'A' | 'B';
export const STAGE_LABELS: Record<Stage, string> = { story: '故事', script: '剧本', bible: '设定集', board: '分镜' };
export type SaveState = 'saved' | 'pending' | 'saving' | 'error';
export function updateScore(row: RatingRow, side: Side, stage: Stage, dimension: Dimension, score: number) {
  const copy = structuredClone(row);
  copy[side][stage].scores[dimension] = copy[side][stage].scores[dimension] === score ? null : score;
  return copy;
}
export function updateStageReason(row: RatingRow, side: Side, stage: Stage, reason: string) {
  const copy = structuredClone(row); copy[side][stage].reason = reason; return copy;
}
export function missingReasons(row: RatingRow) {
  const errors: string[] = [];
  for (const side of ['A', 'B'] as const) for (const [stage, rating] of Object.entries(row[side])) {
    if (Object.values(rating.scores).some(v => v != null) && !rating.reason.trim()) errors.push(`${side}-${stage}`);
  }
  if ((row.constraints.A != null || row.constraints.B != null) && !row.constraints.reason.trim()) errors.push('constraints');
  if (row.preference != null && !row.reason.trim()) errors.push('preference');
  return errors;
}
export const acknowledged = (submitted: string, current: string) => submitted === current;
export function saveLabel(state: SaveState, error: string) {
  return { saved: '已保存', pending: '等待保存', saving: '保存中', error: `保存失败（${error}）` }[state];
}
export const scoreCommand = (run: string) => `npm run eval:creative:score -- evals/creative/runs/${run}`;
export const runEndpoint = (run: string) => `/api/creative-runs/${encodeURIComponent(run)}`;

export interface RatingDocument { cases: RatingRow[] }
export interface BlindCase { id: string; genre: string; A: string; B: string }
export interface BlindData { cases: BlindCase[]; ratings: RatingDocument }
export function ratingError(error: unknown) {
  return error instanceof Error && /[\u4e00-\u9fff]/.test(error.message) ? error.message : '无法连接本地服务，请检查服务后重试';
}
