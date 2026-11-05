import { STAGES, validateArtifact, validateBibleCoverage, validateBoard, type Artifacts } from '../contracts/index.js';
import { validateShotFields } from '../contracts/shot-rules.js';
import { briefStyleLines } from '../contracts/brief-style.js';
import { singlePrompt } from './input.js';
import { fakeArtifacts } from './fake.js';
import { invoke, type Runtime } from './call.js';

export async function runSingle(r: Runtime) {
  // 给出准确格式说明，但不为直出修补 JSON、重拼提示词或重试。
  const fake = fakeArtifacts(r.spec);
  const styles = briefStyleLines(r.spec.brief, fake.board.shots[0], fake.bible).join('\n');
  const prompt = singlePrompt(r.spec) + `\n${styles}\n[规格] 景别 {shot_size}，机位 {camera}，时长 {duration_s} 秒\n各段用换行连接，风格例外仅用于引用对应实体的镜头。`;
  const result = await invoke(r, 'story', 'single', { prompt, direct: {
    system: '你是短片创作者。按用户已确认约束一次交付全部文字产物。不要输出运行信息、模型身份、流程评价或版本编号。',
    fakeText: r.options.singleText ?? JSON.stringify(fake),
  } });
  if (result.stop_reason !== 'stop') throw new Error(`直出未正常结束：${result.stop_reason}`);
  const a: unknown = JSON.parse(result.text);
  if (!a || typeof a !== 'object' || Array.isArray(a) || Object.keys(a).sort().join(',') !== 'bible,board,script,story') throw new Error('直出顶层须恰好四工序');
  for (const stage of STAGES) validateArtifact(stage, (a as Artifacts)[stage]);
  const artifacts = a as Artifacts;
  if (artifacts.board.assembly_template !== 'shot-v2') throw new Error('新产物须用 shot-v2');
  validateShotFields(artifacts.board.shots, true);
  validateBibleCoverage(artifacts.bible, artifacts.script);
  validateBoard(artifacts.board, artifacts.script, artifacts.bible, r.spec.brief);
  return artifacts;
}
