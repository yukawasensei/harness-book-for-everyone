import { rerenderCreative } from './rerender.js';
import { scrubSecrets } from '../agent/model.js';

try {
  if (process.argv.length !== 3) throw new Error('用法：npm run eval:creative:render -- <run_dir>');
  const result = rerenderCreative(process.argv[2]);
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(scrubSecrets(String(error)));
  process.exitCode = 1;
}
