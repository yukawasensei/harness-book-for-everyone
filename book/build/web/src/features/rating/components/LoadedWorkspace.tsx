import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useRatingDraft } from '../hooks/use-rating-draft';
import { ratingProgress, saveLabel, scoreCommand, type BlindData } from '../lib/model';
import { RatingDrawer } from './RatingDrawer';
import { BlindPair } from './BlindPair';
export function LoadedWorkspace({ run, data, onDirtyChange }: { run: string; data: BlindData; onDirtyChange: (dirty: boolean) => void }) {
  const draft = useRatingDraft(run, data.ratings);
  const [selected, setSelected] = useState(data.cases[0].id);
  const row = draft.document.cases.find(r => r.id === selected)!;
  useEffect(() => { onDirtyChange(draft.dirty); }, [draft.dirty, onDirtyChange]);
  return <Tabs value={selected} onValueChange={setSelected} className="min-h-0 flex-1 gap-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <TabsList className="h-auto max-w-full flex-wrap justify-start gap-1" aria-label="案例">
        {data.cases.map(c => {
          const progress = ratingProgress(draft.document.cases.filter(r => r.id === c.id));
          return <TabsTrigger key={c.id} value={c.id} className="gap-2 text-ui">{c.genre}<Badge variant="secondary" className="text-2xs">{progress.completed}/{progress.total}</Badge></TabsTrigger>;
        })}
      </TabsList>
      <div className="flex items-center gap-3">
        <p role="status" className={draft.state === 'error' ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>{saveLabel(draft.state, draft.error)}</p>
        {draft.state === 'error' && <Button variant="outline" size="sm" onClick={draft.retry}>重试保存</Button>}
        <RatingDrawer row={row} onChange={draft.update} state={draft.state} error={draft.error} retry={draft.retry} />
      </div>
    </div>
    {data.cases.map(c => <TabsContent key={c.id} value={c.id} className="mt-0 flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"><BlindPair content={c} /></TabsContent>)}
    <footer className="break-all text-xs text-muted-foreground">评完再揭盲：<code className="font-mono">{scoreCommand(run)}</code></footer>
  </Tabs>;
}
