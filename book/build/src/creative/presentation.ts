import { STAGES, type Artifacts, type Bible, type BoardShot } from '../contracts/index.js';
import { assembleShotPrompt } from '../contracts/prompts.js';
import type { CreativeRecord } from './types.js';

type ObjectValue = Record<string, unknown>;
const object = (v: unknown): v is ObjectValue => !!v && typeof v === 'object' && !Array.isArray(v);
const list = (v: unknown): unknown[] => Array.isArray(v) ? v : [];
const objects = (v: unknown) => list(v).filter(object);
const text = (v: unknown): string => v == null ? '' : typeof v === 'string' ? v : JSON.stringify(v);
const texts = (v: unknown) => list(v).map(text);

function bodies(value: unknown): value is Record<keyof Artifacts, ObjectValue> {
  return object(value) && STAGES.every(stage => object(value[stage]));
}

/** 仅供呈现的宽容投影；不校验、不写回 records，也不改变结构结果。 */
export function presentationArtifacts(record: CreativeRecord): Artifacts | null {
  let source: unknown = record.artifacts;
  if (!bodies(source)) {
    try { source = JSON.parse(record.raw); } catch { return null; }
  }
  if (!bodies(source)) return null;
  const { story, script, bible, board } = source;
  const entity = (e: ObjectValue) => ({ id: text(e.id), name: text(e.name), appears_in: texts(e.appears_in) });
  const settings: Bible = {
    characters: objects(bible.characters).map(e => ({ ...entity(e), role: text(e.role), appearance: text(e.appearance), personality: text(e.personality) })),
    props: objects(bible.props).map(e => ({ ...entity(e), description: text(e.description) })),
    locations: objects(bible.locations).map(e => ({ ...entity(e), description: text(e.description) })),
  };
  const shots = objects(board.shots).map(s => ({
    shot_id: text(s.shot_id), scene_id: text(s.scene_id), location_id: text(s.location_id),
    character_ids: texts(s.character_ids), prop_ids: texts(s.prop_ids),
    shot_size: text(s.shot_size) as BoardShot['shot_size'], duration_s: typeof s.duration_s === 'number' ? s.duration_s : 0,
    purpose: text(s.purpose), camera: text(s.camera), action: text(s.action), dialogue: text(s.dialogue) || undefined,
    shot_part: typeof s.shot_part === 'string' && s.shot_part.trim()
      ? s.shot_part : [text(s.action), text(s.camera)].filter(Boolean).join('\n'),
  }));
  // 未解析的引用只显示编号及缺项占位，不推测实体外貌或删除问题。
  const assemblyBible = structuredClone(settings);
  for (const shot of shots) {
    for (const id of [shot.location_id, ...shot.character_ids, ...shot.prop_ids,
      ...(record.spec.brief.visual_style?.exceptions ?? []).map(e => e.target_id)]) {
      if ([...assemblyBible.locations, ...assemblyBible.characters, ...assemblyBible.props].some(e => e.id === id)) continue;
      const entry = { id, name: id, appears_in: [], description: '（未提供设定）' };
      if (shot.character_ids.includes(id)) assemblyBible.characters.push({ ...entry, role: '', appearance: entry.description, personality: '' });
      else if (shot.prop_ids.includes(id)) assemblyBible.props.push(entry);
      else assemblyBible.locations.push(entry);
    }
  }
  return {
    story: { title: text(story.title), logline: text(story.logline), genre: text(story.genre), audience: text(story.audience),
      target_minutes: typeof story.target_minutes === 'number' ? story.target_minutes : 0, beats: texts(story.beats), tone: text(story.tone) },
    script: { scenes: objects(script.scenes).map(s => ({ scene_id: text(s.scene_id), heading: text(s.heading), summary: text(s.summary),
      lines: objects(s.lines).map(l => l.kind === 'dialogue' ? { kind: 'dialogue' as const, character: text(l.character), text: text(l.text) }
        : { kind: 'action' as const, text: text(l.text) }) })) },
    bible: settings,
    board: { assembly_template: 'shot-v2', shots: shots.map(s => ({ ...s, ...assembleShotPrompt(s, assemblyBible, s.shot_part, record.spec.brief) })) },
  };
}

export function unparsedContent(raw: string) {
  const longest = Math.max(0, ...Array.from(raw.matchAll(/`+/g), m => m[0].length));
  const fence = '`'.repeat(Math.max(3, longest + 1));
  return `# 作品\n\n## 内容无法解析\n\n未能读取完整四工序正文。\n\n## 原文附录\n\n${fence}text\n${raw}\n${fence}\n`;
}
