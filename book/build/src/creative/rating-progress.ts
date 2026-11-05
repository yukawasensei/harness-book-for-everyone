import { STAGES } from '../contracts/index.js';
import { STAGE_DIMENSIONS } from '../project/ratings.js';
import type { RatingRow } from './rating-schema.js';
export function ratingProgress(rows: RatingRow[]) {
  let completed = 0;
  for (const row of rows) {
    for (const side of ['A', 'B'] as const) {
      for (const stage of STAGES) for (const d of STAGE_DIMENSIONS[stage]) {
        if (row[side][stage].scores[d] != null && row[side][stage].reason.trim()) completed++;
      }
      if (row.constraints[side] != null && row.constraints.reason.trim()) completed++;
    }
    if (row.preference != null && row.reason.trim()) completed++;
  }
  return { completed, total: rows.length * (2 * STAGES.reduce((sum, s) => sum + STAGE_DIMENSIONS[s].length, 0) + 3) };
}
