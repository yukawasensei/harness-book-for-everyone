import { useRef, useState } from 'react';
import { STAGES, type Stage } from '../../../../../src/contracts/index.js';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import { STAGE_LABELS } from '../lib/model';
import { BlindMarkdown } from './BlindMarkdown';
export function BlindPair({ content }: { content: { A: string; B: string } }) {
  const root = useRef<HTMLDivElement>(null);
  const [aligned, setAligned] = useState(false);
  function jump(stage: Stage) {
    for (const side of ['A', 'B']) {
      const target = root.current?.querySelector<HTMLElement>(`#${side}-${stage}`);
      const viewport = target?.closest<HTMLElement>('[data-radix-scroll-area-viewport]');
      if (target && viewport) viewport.scrollTo({ top: viewport.scrollTop + target.getBoundingClientRect().top - viewport.getBoundingClientRect().top - 12 });
    }
  }
  return <div ref={root} className="flex min-h-0 flex-1 flex-col gap-3">
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-2 text-xs text-muted-foreground"><Switch checked={aligned} onCheckedChange={setAligned} />按工序对齐</label>
      {aligned && <nav className="flex flex-wrap gap-1" aria-label="工序锚点">{STAGES.map(stage => <Button key={stage} size="sm" variant="ghost" onClick={() => jump(stage)}>{STAGE_LABELS[stage]}</Button>)}</nav>}
    </div>
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 md:grid-cols-2">
      {(['A', 'B'] as const).map(side => <section key={side} aria-label={`作品 ${side}`} className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card">
        <h2 className="border-b border-border bg-muted/30 px-4 py-2 text-sm font-semibold">作品 {side}</h2>
        <ScrollArea className="min-h-0 flex-1" data-reading-side={side}><div className="p-4 sm:p-6"><BlindMarkdown markdown={content[side]} side={side} /></div></ScrollArea>
      </section>)}
    </div>
  </div>;
}
