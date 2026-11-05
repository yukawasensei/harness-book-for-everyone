import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { scanLeaks, writeMappedBlind, type BlindKey } from './blind.js';
import type { CreativeRecord } from './types.js';

/** 递归检查内容和相对文件名；报告只含匿名路径，不包含私有映射。 */
export function scanBlindDirectory(dir: string, models: string[]) {
  let files = 0;
  const hits: { file: string; matches: string[] }[] = [];
  function walk(base: string) {
    for (const entry of readdirSync(base, { withFileTypes: true })) {
      const path = join(base, entry.name), file = relative(dir, path);
      if (entry.isDirectory()) walk(path);
      else {
        files++;
        const matches = [...scanLeaks(file, models), ...scanLeaks(readFileSync(path, 'utf8'), models)];
        if (matches.length) hits.push({ file, matches });
      }
    }
  }
  walk(dir);
  return { files, hits };
}

export function rerenderCreative(dir: string) {
  dir = resolve(dir);
  const key = JSON.parse(readFileSync(join(dir, 'key.json'), 'utf8')) as BlindKey;
  const recordsDir = realpathSync(join(dir, 'records'));
  const readRecord = (path: string): CreativeRecord => {
    const resolved = realpathSync(resolve(dir, path)), name = relative(recordsDir, resolved);
    if (isAbsolute(name) || name === '..' || name.startsWith(`..${sep}`)) throw new Error('记录路径超出 records 目录');
    return JSON.parse(readFileSync(resolved, 'utf8')) as CreativeRecord;
  };
  // 先完整生成并扫描临时包；任何错误都不移动现有 blind/。
  const staging = mkdtempSync(join(dir, '.blind-render-'));
  const models = writeMappedBlind(staging, key, readRecord);
  const blind = join(dir, 'blind');
  // 评分文件保持字节不变，不能因重新封包丢失人工劳动。
  for (const file of ['ratings.template.json', 'ratings.json']) {
    if (existsSync(join(blind, file))) copyFileSync(join(blind, file), join(staging, file));
  }
  const scan = scanBlindDirectory(staging, models);
  writeFileSync(join(dir, 'leak-scan.json'), JSON.stringify(scan, null, 2) + '\n');
  if (scan.hits.length) throw new Error('盲评目录泄露扫描失败；旧包保留，临时包未分发');
  let archive = join(dir, 'blind.prev');
  for (let n = 2; existsSync(archive); n++) archive = join(dir, `blind.prev.${n}`);
  if (existsSync(blind)) renameSync(blind, archive);
  try { renameSync(staging, blind); }
  catch (error) {
    if (existsSync(archive) && !existsSync(blind)) renameSync(archive, blind);
    throw error;
  }
  return { ...scan, archive: relative(dir, archive), files_list: readdirSync(blind).sort() };
}
