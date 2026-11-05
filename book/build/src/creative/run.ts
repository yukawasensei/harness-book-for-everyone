import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCreativeEnv, runCreative } from './runner.js';
import { scrubSecrets } from '../agent/model.js';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
try {
  const result = await runCreative(root, parseCreativeEnv(process.env));
  console.log(`RUN_DIR=${relative(root, result.dir)}`);
  console.log(`配对 ${result.key.pairs.length}；结构失败 ${result.structure_failures}；评分前仅分发 blind/，不要打开 key.json。`);
  if (result.structure_failures) process.exitCode = 1;
} catch (error) { console.error(scrubSecrets(String(error))); process.exitCode = 1; }
