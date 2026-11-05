import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { scoreRun, scoreMarkdown } from './score.js';
import { scrubSecrets } from '../agent/model.js';
try {
  if (process.argv.length !== 3) throw new Error('用法：npm run eval:creative:score -- <run_dir>');
  const dir = resolve(process.argv[2]), result = scoreRun(dir);
  writeFileSync(join(dir, 'score.json'), scrubSecrets(JSON.stringify(result, null, 2)) + '\n');
  const report = scoreMarkdown(result); writeFileSync(join(dir, 'score.md'), scrubSecrets(report)); console.log(report);
} catch (error) { console.error(scrubSecrets(String(error))); process.exitCode = 1; }
