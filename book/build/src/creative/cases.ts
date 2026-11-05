import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateBrief, type Brief } from '../contracts/brief.js';

export interface CreativeCase { id: string; genre: string; idea: string; brief: Brief }
const genres = ['悬疑', '喜剧', '情感/日常', '科幻'];
export function loadCreativeCases(root: string, input: unknown = JSON.parse(readFileSync(join(root, 'evals/creative/cases.json'), 'utf8'))): CreativeCase[] {
  if (!Array.isArray(input) || input.length !== 4) throw new Error('创作用例须为四题材');
  const ids = new Set<string>(), seen = new Set<string>();
  for (const c of input) {
    if (!c || typeof c.id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(c.id) || ids.has(c.id)) throw new Error('case ID 不合法或重复');
    ids.add(c.id);
    if (!genres.includes(c.genre) || seen.has(c.genre)) throw new Error('题材须各覆盖一次');
    seen.add(c.genre);
    if (typeof c.idea !== 'string' || !c.idea.trim()) throw new Error('缺少一句点子');
    validateBrief(c.brief);
    const { sources, ...values } = c.brief;
    const leaves = (v: object): unknown[] => Object.values(v).flatMap(x => x && typeof x === 'object' ? leaves(x) : [x]);
    if (leaves(sources).some(s => s !== 'user')) throw new Error('评测字段来源须全部为 user');
    if (!values.max_locations || !values.max_characters || !values.logline_hint || !values.visual_style?.medium
      || !values.visual_style.palette || !values.visual_style.lighting || !values.visual_style.era || !values.visual_style.exceptions?.length) throw new Error('须完整 brief、视觉风格与至少一条例外');
  }
  return structuredClone(input);
}
