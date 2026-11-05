import { assembleBoard, type Artifacts, type Stage } from '../contracts/index.js';
import { boardInput } from '../contracts/board.js';
import type { CreativeCase } from './cases.js';
import type { Turn } from '../testing/fake-model.js';

/** 本系列独立原创离线产物，只检验机制，不充当创作质量证据。 */
export function fakeArtifacts(spec: CreativeCase): Artifacts {
  const [name, place, prop] = spec.brief.must_include;
  const story = { title: `${prop}的另一面`, logline: spec.idea, genre: spec.genre, audience: spec.brief.audience,
    target_minutes: spec.brief.target_minutes, beats: [spec.idea, `${name}发现${prop}与原来的预期不同。`, `${name}停止掩饰，提出一个可以撤回的试验。`, `${name}保留证据，也为下一次选择留出余地。`], tone: '克制，用动作表现选择' };
  const script = { scenes: [{ scene_id: 'S01', heading: `内景·${place}·午后`, summary: spec.idea, lines: [
    { kind: 'action' as const, text: `${name}看着${prop}，在记录纸上划出一条线。` },
    { kind: 'dialogue' as const, character: name, text: '这次先由我确认。' },
    { kind: 'action' as const, text: `${name}将记录纸留在桌边，伸手停止原来的操作。` },
  ] }] };
  const bible = { characters: [{ id: 'C01', name, role: '面对异常并承担选择的人', appearance: '成年短发人物，灰色棉布夹克，黑色长裤，白色布鞋。', personality: '谨慎，习惯独立核对事实。', appears_in: ['S01'] }],
    props: [{ id: 'P01', name: prop, description: `${prop}为掌心大小的方形器物，磨砂表面，边缘有细窄刻线。`, appears_in: ['S01'] }],
    locations: [{ id: 'L01', name: place, description: `${place}空间狭长，灰色墙面，木质长桌，右侧有窄窗。`, appears_in: ['S01'] }] };
  const board = assembleBoard({ shots: [1, 2].map((n) => ({ shot_id: `S01-0${n}`, scene_id: 'S01', location_id: 'L01', character_ids: ['C01'], prop_ids: ['P01'],
    shot_size: n === 1 ? '中景' : '近景', camera: '固定平视机位', duration_s: 30,
    purpose: n === 1 ? '建立人物面对异常的迟疑' : '以手部动作呈现主动承担的选择',
    action: n === 1 ? `${name}停在桌边核对记录。` : `${name}伸手停止操作，留下记录纸。`,
    shot_part: n === 1 ? `${name}停在桌边，视线在器物与记录纸之间移动，保持静止构图。` : `${name}伸手停止操作，记录纸保留在画面右下角，动作后停顿。`,
  })) }, script, bible, spec.brief);
  return { story, script, bible, board };
}
export function fakeDirections(spec: CreativeCase) {
  return { options: [
    { option_id: 'D1', title: '可见的选择', logline: spec.idea, protagonist_choice: '保留证据并亲自确认', ending: '留出撤回余地', brief_fit: spec.brief.theme, risk: '动作需要明确' },
    { option_id: 'D2', title: '让对方先确认', logline: `面对异常，${spec.brief.must_include[0]}把最后一步交给来访者。`, protagonist_choice: '请求共同承担', ending: '两人对照记录', brief_fit: '同一空间两人互动', risk: '对白可能过多' },
  ] };
}
export function fakeTurns(spec: CreativeCase, stage: Stage, purpose: string): Turn[] {
  const a = fakeArtifacts(spec);
  if (purpose === 'directions') return [{ call: 'write_draft', args: { artifact: a.story } }, { call: 'propose_directions', args: fakeDirections(spec) }];
  if (purpose === 'diagnosis') {
    const location = { story: 'title', script: 'S01.heading', bible: 'C01.name', board: 'S01-01.action' }[stage];
    const quote = { story: a.story.title, script: a.script.scenes[0].heading, bible: a.bible.characters[0].name, board: a.board.shots[0].action }[stage];
    const dimension = { story: 'structure', script: 'structure', bible: 'character', board: 'filmability' }[stage];
    return [{ call: 'read_version', args: {} }, { call: 'submit_diagnosis', args: { diagnosis: { summary: '离线返工路径验证', issues: [{ issue_id: 'I01', dimension, location, quote, problem: '动作还可更明确', cause: '缺少可见反馈', fix: '保留记录纸的位置供观众核对', severity: 'major' }] } } }];
  }
  const turns: Turn[] = [];
  if (stage === 'script') turns.push(...a.script.scenes.map(scene => ({ call: 'write_scene', args: { scene } })));
  else if (stage === 'board') turns.push({ call: 'write_scene_shots', args: { scene: { scene_id: 'S01', shots: boardInput(a.board).shots } } });
  else turns.push({ call: 'write_draft', args: { artifact: a[stage] } });
  if (stage === 'script' || stage === 'board') turns.push({ call: 'finalize_draft', args: {} });
  turns.push({ text: '完成' });
  return turns;
}
