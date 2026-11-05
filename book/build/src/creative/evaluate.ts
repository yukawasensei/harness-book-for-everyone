import { relative } from 'node:path';
import { ProjectStore } from '../project/store.js';
import { configuredModel, scrubSecrets } from '../agent/model.js';
import { sumUsage } from '../eval/usage.js';
import { confirmedInput } from './input.js';
import { runSingle } from './single.js';
import { runHarness } from './harness.js';
import type { CreativeCase } from './cases.js';
import type { Arm, CreativeOptions, CreativeRecord } from './types.js';

export async function evaluateCreative(root: string, projectRoot: string, spec: CreativeCase, arm: Arm, options: CreativeOptions): Promise<CreativeRecord> {
  const started = Date.now();
  const model = options.model ?? (options.fake ? { provider: 'ollama', id: 'qwen3.8:27b' } : configuredModel(root));
  const store = new ProjectStore(projectRoot), project = store.create(spec.idea);
  const record: CreativeRecord = { id: spec.id, genre: spec.genre, arm, fake: options.fake,
    model: `${options.fake ? 'fake:' : ''}${model.provider}/${model.id}`, spec, confirmed_input: confirmedInput(spec),
    brief_version: store.saveBrief(project.id, spec.brief), protocol: 'creative-paired-v1', prompt_version: 'creative-input-v1', assembly_template: 'shot-v2',
    artifacts: {}, raw: '', structure_pass: false, constraint_adherence: null, errors: [], stop_reason: 'runtime_error', calls: [], duration_ms: 0,
    model_calls: 0, usage: null, tool_calls: 0, rejected_calls: 0, project: relative(root, store.projectDir(project.id)),
    selection: { strategy: 'none', option_id: null, duration_ms: 0 } };
  const runtime = { root, store, id: project.id, spec, options: { ...options, model }, calls: record.calls };
  try {
    if (arm === 'single') record.artifacts = await runSingle(runtime);
    else await runHarness(runtime, arm, record);
    record.structure_pass = true; record.stop_reason = 'completed';
  } catch (error) {
    record.errors.push(scrubSecrets(String(error)));
    record.stop_reason = record.calls.at(-1)?.stop_reason === 'stop' ? 'structure_failure' : record.calls.at(-1)?.stop_reason ?? 'runtime_error';
  }
  record.raw = record.calls.flatMap(c => (c.output as import('@earendil-works/pi-ai').AssistantMessage[]).flatMap(m => m.content.flatMap(p => p.type === 'text' ? [p.text] : []))).join('\n');
  record.duration_ms = Date.now() - started;
  record.model_calls = record.calls.reduce((s, c) => s + c.model_calls, 0);
  record.tool_calls = record.calls.reduce((s, c) => s + c.tool_calls, 0);
  record.rejected_calls = record.calls.reduce((s, c) => s + c.rejected_calls, 0);
  record.usage = sumUsage(record.calls.flatMap(c => c.usage ? [c.usage] : [])) ?? null;
  record.errors.push(...record.calls.flatMap(c => c.errors));
  return record;
}
