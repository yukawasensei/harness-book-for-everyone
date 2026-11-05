import { lstatSync, realpathSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { HttpError } from './http.js';

export function safeParts(value: string) {
  const parts = value.split('/');
  if (isAbsolute(value) || !parts.length || parts.some(p => p === '.' || p === '..' || !/^[a-zA-Z0-9_.+-]+$/.test(p))) {
    throw new HttpError(403, '运行路径不合法，不能越出盲评目录');
  }
  return parts;
}
/** 不跟随任何符号链接，包括 runs 根目录和 blind 内的文件。 */
export function checkedPath(root: string, parts: string[], optional = false): string | null {
  const base = realpathSync(root);
  let path = base;
  for (let i = 0; i < parts.length; i++) {
    path = join(path, parts[i]);
    let stat;
    try { stat = lstatSync(path); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        if (optional) return null;
        throw new HttpError(404, '盲评文件或运行不存在');
      }
      throw error;
    }
    if (stat.isSymbolicLink()) throw new HttpError(403, '盲评路径不允许符号链接');
    if (i < parts.length - 1 && !stat.isDirectory()) throw new HttpError(403, '盲评路径必须为目录');
    const rel = relative(base, realpathSync(path));
    if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) throw new HttpError(403, '盲评路径越界');
  }
  return resolve(path);
}
export const RUNS_PARTS = ['evals', 'creative', 'runs'];
export function blindPath(root: string, run: string) {
  return checkedPath(root, [...RUNS_PARTS, ...safeParts(run), 'blind'])!;
}
export function blindFile(blind: string, name: string, optional = false) {
  if (!/^(?:ratings(?:\.template)?\.json|[a-zA-Z0-9_-]+-[AB]\.md)$/.test(name)) throw new HttpError(403, '只能访问盲评作品与评分文件');
  return checkedPath(blind, [name], optional);
}
