import { Lexer, type Token } from 'marked';
import type { Stage } from '../../../../../src/contracts/index.js';
const stageNames: Record<string, Stage> = { 故事: 'story', 剧本: 'script', 设定集: 'bible', 分镜: 'board', 分镜板: 'board' };
/** 先解析 Markdown，围栏中的伪标题不会参与工序定位。 */
export function markdownBlocks(markdown: string): { token: Token; stage?: Stage }[] {
  const seen = new Set<Stage>();
  return Lexer.lex(markdown).filter(token => token.type !== 'space').map(token => {
    const stage = token.type === 'heading' && token.depth === 2 ? stageNames[token.text] : undefined;
    if (!stage || seen.has(stage)) return { token };
    seen.add(stage); return { token, stage };
  });
}
