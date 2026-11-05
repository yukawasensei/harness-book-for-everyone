import type { IncomingMessage } from 'node:http';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { relative } from 'node:path';
import { ratingProgress } from '../creative/rating-progress.js';
import { blindFile, blindPath, checkedPath, RUNS_PARTS } from './creative-paths.js';
import { readRatings, saveRatings } from './creative-ratings.js';
import { body, HttpError } from './http.js';
function listRuns(root: string) {
  const base = checkedPath(root, RUNS_PARTS, true);
  if (!base) return [];
  const runs: { path: string; time: string; caseCount: number; progress: ReturnType<typeof ratingProgress> }[] = [];
  function visit(parts: string[]) {
    const dir = checkedPath(base!, parts)!;
    const blind = checkedPath(dir, ['blind'], true);
    if (blind) {
      const ratings = readRatings(blind);
      runs.push({ path: relative(base!, dir).split('\\').join('/'), time: statSync(dir).mtime.toISOString(), caseCount: ratings.cases.length, progress: ratingProgress(ratings.cases) });
      return;
    }
    if (parts.length >= 2) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.isSymbolicLink() || !/^[a-zA-Z0-9_.+-]+$/.test(entry.name)) continue;
      try { visit([...parts, entry.name]); }
      catch (error) { if (!(error instanceof HttpError)) throw error; } // 坏包不影响其他运行。
    }
  }
  visit([]);
  return runs.sort((a, b) => b.path.localeCompare(a.path));
}
export async function routeCreative(request: IncomingMessage, parts: string[], root: string, hosted: boolean, send: (status: number, data: unknown) => void) {
  if (parts[0] !== 'api' || parts[1] !== 'creative-runs') return false;
  if (hosted) throw new HttpError(403, '创作盲评仅在本地模式可用');
  if (parts.length === 2 && request.method === 'GET') { send(200, listRuns(root)); return true; }
  if (parts.length !== 4 || !['blind', 'ratings'].includes(parts[3])) throw new HttpError(404, '盲评接口不存在');
  const blind = blindPath(root, parts[2]);
  if (parts[3] === 'blind' && request.method === 'GET') {
    const ratings = readRatings(blind);
    const cases = ratings.cases.map(row => ({ id: row.id, genre: row.genre ?? row.id,
      A: readFileSync(blindFile(blind, `${row.id}-A.md`)!, 'utf8'), B: readFileSync(blindFile(blind, `${row.id}-B.md`)!, 'utf8') }));
    send(200, { cases, ratings }); return true;
  }
  if (parts[3] === 'ratings' && request.method === 'PUT') { send(200, saveRatings(blind, await body(request))); return true; }
  throw new HttpError(404, '盲评接口不存在');
}
