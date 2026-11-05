import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { configuredModel, scrubSecrets } from '../agent/model.js';
import { loadCreativeCases } from './cases.js';
import { evaluateCreative } from './evaluate.js';
import { ARMS, type Arm, type CreativeOptions } from './types.js';
import { writeBlindPackage, type PairInput } from './blind.js';

export interface RunOptions extends CreativeOptions { arms: Arm[]; repeat: number; seed: string }
function validate(options: RunOptions) {
  if (options.arms.length !== 2 || new Set(options.arms).size !== 2) throw new Error('ARMS 须恰好两个不同组');
  if (options.arms.some(a => !ARMS.includes(a))) throw new Error('ARMS 组别不合法');
  if (!Number.isSafeInteger(options.repeat) || options.repeat < 1) throw new Error('REPEAT 须为正整数');
  if (!options.seed.trim()) throw new Error('SEED 须非空');
  if (options.strategy && !['D1', 'third-party'].includes(options.strategy)) throw new Error('方向策略不合法');
  if (options.strategy === 'third-party' && !options.selectorModel) throw new Error('第三方方向选择需要 SELECTOR_MODEL_ID');
  for (const n of [options.maxTokens, options.timeoutMs]) if (n !== undefined && (!Number.isSafeInteger(n) || n < 1)) throw new Error('token 与超时预算须为正整数');
}
function modelSpec(full: string) {
  const slash = full.indexOf('/');
  if (slash < 1 || slash === full.length - 1) throw new Error('模型格式须为 provider/id');
  return { provider: full.slice(0, slash), id: full.slice(slash + 1) };
}
export function parseCreativeEnv(env: NodeJS.ProcessEnv): RunOptions {
  const value = env.REPEAT ?? '1';
  if (!/^[1-9]\d*$/.test(value)) throw new Error('REPEAT 须为正整数');
  const strategy = env.DIRECTION_STRATEGY ?? 'D1';
  if (strategy !== 'D1' && strategy !== 'third-party') throw new Error('方向策略须为 D1/third-party');
  const options: RunOptions = { fake: env.EVAL_FAKE === '1', arms: (env.ARMS ?? 'single,harness').split(',') as Arm[], repeat: Number(value),
    seed: env.SEED ?? randomBytes(16).toString('hex'), strategy,
    selectorModel: env.SELECTOR_MODEL_ID ? modelSpec(env.SELECTOR_MODEL_ID) : undefined,
    maxTokens: Number(env.CREATIVE_MAX_TOKENS ?? 8192), timeoutMs: Number(env.CREATIVE_TIMEOUT_MS ?? 600_000) };
  validate(options); return options;
}
export async function runCreative(root: string, options: RunOptions, outputDir?: string) {
  validate(options);
  const specs = loadCreativeCases(root);
  const model = options.model ?? (options.fake ? { provider: 'ollama', id: 'qwen3.8:27b' } : configuredModel(root));
  if (options.strategy === 'third-party' && options.selectorModel?.provider === model.provider && options.selectorModel.id === model.id) throw new Error('第三方选择须使用不同模型');
  const modelLabel = `${options.fake ? 'fake-' : ''}${model.provider}-${model.id}`.replace(/[^a-zA-Z0-9._-]/g, '-');
  const dir = outputDir ?? join(root, 'evals/creative/runs', modelLabel, `${new Date().toISOString().replace(/[:.]/g, '-')}-${randomBytes(3).toString('hex')}`);
  mkdirSync(join(dir, 'records'), { recursive: true });
  const save = (file: string, value: unknown) => writeFileSync(join(dir, file), scrubSecrets(JSON.stringify(value, null, 2)) + '\n', { mode: 0o600 });
  save('run.json', { protocol: 'creative-paired-v1', fake: options.fake, model, arms: options.arms, repeat: options.repeat,
    strategy: options.strategy ?? 'D1', selectorModel: options.selectorModel, maxTokens: options.maxTokens ?? 8192,
    timeout_ms: options.timeoutMs ?? 600_000, context_notes: '同模型、同确认 brief、同交付长度与每次响应上限；总调用预算不同且另报成本；自动方向选择，人工操作耗时为零。' });
  const pairs: PairInput[] = [];
  for (const spec of specs) for (let attempt = 1; attempt <= options.repeat; attempt++) {
    const id = options.repeat === 1 ? spec.id : `${spec.id}-r${String(attempt).padStart(2, '0')}`;
    const pair: PairInput = { id, genre: spec.genre, attempt, records: [] };
    // 逐轮交替两组执行先后；候选显示位置由 seed 独立随机。
    const arms = attempt % 2 ? options.arms : [...options.arms].reverse();
    for (const arm of arms) {
      const record = await evaluateCreative(root, join(dir, 'projects'), spec, arm, { ...options, model });
      save(`records/${id}-${arm}.json`, { ...record, attempt }); pair.records.push(record);
    }
    pairs.push(pair);
  }
  const key = writeBlindPackage(dir, pairs, options.seed);
  return { dir, key, structure_failures: pairs.flatMap(p => p.records).filter(r => !r.structure_pass).length };
}
