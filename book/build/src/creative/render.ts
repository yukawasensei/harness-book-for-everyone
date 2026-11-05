import { renderBoardMarkdown } from '../contracts/board-export.js';
import type { CreativeRecord } from './types.js';

/** 两组共用正文渲染，只投影创作字段；来源/版本留在私有记录。 */
export function renderCreative(record: CreativeRecord): string {
  const { story, script, bible, board } = record.artifacts;
  if (!story && !script && !bible && !board) return `# 作品\n\n${record.raw || '（暂无正文）'}\n`;
  const sections = ['# 作品', '## 故事'];
  if (story) sections.push(story.title, story.logline, `类型：${story.genre}；观众：${story.audience}；目标：${story.target_minutes} 分钟`, ...story.beats, `基调：${story.tone}`);
  sections.push('## 剧本');
  for (const scene of script?.scenes ?? []) sections.push(`### ${scene.scene_id} ${scene.heading}`, scene.summary,
    ...scene.lines.map(line => line.kind === 'dialogue' ? `${line.character}：${line.text}` : line.text));
  sections.push('## 设定集');
  if (bible) for (const entry of [...bible.characters, ...bible.props, ...bible.locations]) {
    sections.push(`### ${entry.id} ${entry.name}`, 'appearance' in entry ? `${entry.role}\n\n${entry.appearance}\n\n${entry.personality}` : entry.description,
      `出场：${entry.appears_in.join('、')}`);
  }
  sections.push('## 分镜');
  if (board) {
    const exported = renderBoardMarkdown(board, 1, { title: story?.title ?? '作品', basedOn: { story: 1, script: 1, bible: 1 } });
    sections.push(exported.slice(exported.indexOf('## ')));
  }
  return sections.join('\n\n') + '\n';
}
