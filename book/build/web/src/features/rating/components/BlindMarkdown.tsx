import { useMemo } from 'react';
import { markdownBlocks } from '../lib/markdown';
import { MarkdownToken } from './MarkdownToken';
export function BlindMarkdown({ markdown, side }: { markdown: string; side: 'A' | 'B' }) {
  const blocks = useMemo(() => markdownBlocks(markdown), [markdown]);
  return <div className="min-w-0 space-y-3 break-words text-sm text-foreground">
    {blocks.map(({ token, stage }, i) => <div key={i} id={stage ? `${side}-${stage}` : undefined} className="scroll-mt-3"><MarkdownToken token={token} /></div>)}
  </div>;
}
