import { STAGES } from '../../../../../src/contracts/index.js';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { saveLabel, type RatingRow, type SaveState } from '../lib/model';
import { StageScores } from './StageScores';
import { CaseVerdict } from './CaseVerdict';
export function RatingDrawer({ row, onChange, state, error, retry }: {
  row: RatingRow; onChange: (row: RatingRow) => void; state: SaveState; error: string; retry: () => void;
}) {
  return <Sheet><SheetTrigger asChild><Button size="sm">填写评分</Button></SheetTrigger>
    <SheetContent className="w-full gap-0 sm:w-full sm:max-w-4xl">
      <SheetHeader className="border-b border-border pr-12"><SheetTitle>{row.genre ?? row.id} · 内容评分</SheetTitle>
        <SheetDescription>每道工序按适用维度评分；没有依据留空。</SheetDescription>
        <p role="status" className={state === 'error' ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>{saveLabel(state, error)}</p>
        {state === 'error' && <Button variant="outline" size="sm" onClick={retry}>重试保存</Button>}
      </SheetHeader>
      <ScrollArea className="min-h-0 flex-1"><div className="p-4 sm:p-6">
        <div className="grid gap-6 md:grid-cols-2">{(['A', 'B'] as const).map(side => <section key={side} className="min-w-0" aria-label={`${side}评分`}>
          <h2 className="text-base font-semibold">作品 {side}</h2>
          {STAGES.map(stage => <StageScores key={stage} row={row} side={side} stage={stage} onChange={onChange} />)}
        </section>)}</div>
        <CaseVerdict row={row} onChange={onChange} />
      </div></ScrollArea>
    </SheetContent>
  </Sheet>;
}
