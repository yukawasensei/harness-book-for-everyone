import { readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { STAGES } from '../contracts/index.js';
import { STAGE_DIMENSIONS } from '../project/ratings.js';
import { validateRow, type RatingRow } from '../creative/rating-schema.js';
import { blindFile } from './creative-paths.js';
import { HttpError } from './http.js';
export interface RatingDocument { cases: RatingRow[] }
export function readRatings(blind: string, templateOnly = false): RatingDocument {
  const path = !templateOnly && blindFile(blind, 'ratings.json', true) || blindFile(blind, 'ratings.template.json')!;
  try { return validateRatings(JSON.parse(readFileSync(path, 'utf8'))); }
  catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(422, '盲评评分文件格式不合法');
  }
}
export function validateRatings(value: unknown, ids?: string[]): RatingDocument {
  const fail = (message: string): never => { throw new HttpError(422, message); };
  if (!value || typeof value !== 'object' || !('cases' in value) || !Array.isArray(value.cases)) fail('评分必须包含案例列表');
  const rows = (value as { cases: RatingRow[] }).cases;
  const seen = new Set<string>();
  for (const row of rows) {
    try { validateRow(row); }
    catch (error) { fail(error instanceof Error && !(error instanceof TypeError) ? error.message : '评分格式不合法'); }
    if (!/^[a-zA-Z0-9_-]+$/.test(row.id) || seen.has(row.id) || ids && !ids.includes(row.id)) fail('评分用例重复或不在盲评包中');
    seen.add(row.id);
    if (typeof row.reason !== 'string' || typeof row.constraints.reason !== 'string' || STAGES.some(s => ['A', 'B'].some(side => typeof row[side as 'A' | 'B'][s].reason !== 'string'))) fail('评分理由必须是文字');
  }
  if (ids && seen.size !== ids.length) fail('整份保存须保留全部案例，未评项请留空');
  // 只返回评分契约中的字段，忽略任何附带的私有元数据。
  return { cases: rows.map(row => {
    const side = (key: 'A' | 'B') => Object.fromEntries(STAGES.map(stage => [stage, {
      scores: Object.fromEntries(STAGE_DIMENSIONS[stage].map(d => [d, row[key][stage].scores[d] ?? null])), reason: row[key][stage].reason,
    }])) as RatingRow['A'];
    return { id: row.id, ...(typeof row.genre === 'string' ? { genre: row.genre } : {}), ...(Number.isInteger(row.attempt) ? { attempt: row.attempt } : {}),
      A: side('A'), B: side('B'), preference: row.preference ?? null, reason: row.reason,
      constraints: { A: row.constraints.A ?? null, B: row.constraints.B ?? null, reason: row.constraints.reason } };
  }) };
}
export function saveRatings(blind: string, input: unknown) {
  const template = readRatings(blind, true);
  const ratings = validateRatings(input, template.cases.map(r => r.id));
  blindFile(blind, 'ratings.json', true); // 现有评分若为链接，禁止覆盖。
  const temp = join(blind, `.ratings-${randomUUID()}.tmp`);
  try {
    writeFileSync(temp, JSON.stringify(ratings, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    renameSync(temp, join(blind, 'ratings.json'));
  } finally {
    try { unlinkSync(temp); } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  }
  return ratings;
}
