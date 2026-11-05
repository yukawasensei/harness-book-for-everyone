import { STAGES } from '../contracts/index.js';
import { confirmedInput } from './input.js';
import { invoke, type Runtime } from './call.js';
import type { CreativeRecord, Arm } from './types.js';

async function stageRun(r: Runtime, stage: typeof STAGES[number], purpose: string, version?: number) {
  const result = await invoke(r, stage, purpose, { prompt: confirmedInput(r.spec), version });
  const expected = purpose === 'directions' ? 'directions_proposed' : purpose === 'diagnosis' ? 'diagnosis_submitted' : 'draft_written';
  if (result.stop_reason !== expected) throw new Error(`${stage}/${purpose}: ${result.stop_reason}`);
}
export async function runHarness(r: Runtime, arm: Arm, record: CreativeRecord) {
  if (arm === 'harness-no-directions') {
    const started = Date.now();
    record.selection.result = r.store.selectDirection(r.id, { skip: true, note: '评测消融：点子与简报已明确，跳过方向候选' }).selection;
    record.selection.strategy = 'skip'; record.selection.duration_ms = Date.now() - started;
  } else {
    await stageRun(r, 'story', 'directions');
    const started = Date.now(), directions = r.store.readDirections(r.id);
    const strategy = r.options.strategy ?? 'D1';
    record.selection.strategy = strategy;
    let optionId = 'D1';
    if (strategy === 'third-party') {
      const selector = r.options.selectorModel;
      if (!selector || `${selector.provider}/${selector.id}` === record.model.replace(/^fake:/, '')) throw new Error('第三方选择须配置不同的 selectorModel');
      const result = await invoke(r, 'story', 'selection', { model: selector,
        prompt: `${confirmedInput(r.spec)}\n候选：${JSON.stringify(directions)}\n仅按 brief 适配度选一项，返回 JSON {"option_id":"D1或D2或D3","reason":"理由"}，不要评分作品。`,
        direct: { system: '你是独立方向选择者，不是作品评分者。只比较已确认简报适配度。', fakeText: '{"option_id":"D2","reason":"两人互动适配单室规模"}' } });
      if (result.stop_reason !== 'stop') throw new Error('第三方选择失败');
      const value = JSON.parse(result.text);
      if (!value || typeof value.reason !== 'string' || !value.reason.trim() || !directions.direction_set?.options.some(d => d.option_id === value.option_id)) throw new Error('第三方选择结果不合法');
      optionId = value.option_id; record.selection.result = value;
    }
    r.store.selectDirection(r.id, { option_id: optionId, note: `仅评测的 ${strategy} 自动选择；不代表人工偏好` });
    record.selection.option_id = optionId; record.selection.duration_ms = Date.now() - started;
    record.selection.result ??= r.store.readDirections(r.id).selection;
  }
  for (const stage of STAGES) {
    await stageRun(r, stage, 'stage');
    let version = r.store.load(r.id).stages[stage].versions.at(-1)!;
    if (arm === 'harness+diagnosis') {
      await stageRun(r, stage, 'diagnosis', version);
      const diagnosis = r.store.readDiagnoses(r.id, stage, version).latest!;
      const issues = diagnosis.diagnosis!.issues.filter(i => i.severity === 'blocker' || i.severity === 'major');
      if (issues.length) {
        r.store.requestChanges(r.id, stage, version, '仅评测：最多自动返工一次', issues.map(i => i.issue_id), diagnosis.id);
        await stageRun(r, stage, 'revision', version);
        version = r.store.load(r.id).stages[stage].versions.at(-1)!;
      }
    }
    r.store.adopt(r.id, stage, version);
    Object.assign(record.artifacts, { [stage]: r.store.readAdopted(r.id, stage) });
  }
}
