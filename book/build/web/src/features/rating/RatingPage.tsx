import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ratingError } from './lib/model';
import { RatingWorkspace } from './components/RatingWorkspace';
interface RunSummary { path: string; time: string; caseCount: number; progress: { completed: number; total: number } }
export function RatingPage() {
  const [runs, setRuns] = useState<RunSummary[]>();
  const [run, setRun] = useState('');
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setError('');
    void api<RunSummary[]>('/api/creative-runs', undefined, controller.signal).then(list => {
      if (controller.signal.aborted) return;
      setRuns(list); if (list.length === 1) setRun(list[0].path);
    }).catch(err => { if (!controller.signal.aborted) setError(ratingError(err)); });
    return () => controller.abort();
  }, [attempt]);
  return <TooltipProvider><main className="flex h-dvh min-h-0 flex-col bg-background text-foreground">
    <header className="shrink-0 border-b border-border bg-card px-4 py-3 sm:px-6">
      <p className="text-sm font-medium">只评内容，不看长度；评完再揭盲</p>
    </header>
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 sm:p-6">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <h1 className="text-lg font-semibold">创作盲评</h1>
        <label htmlFor="rating-run" className="sr-only">选择运行</label>
        <select id="rating-run" value={run} disabled={dirty} onChange={event => setRun(event.target.value)}
          className="h-9 min-w-0 max-w-full flex-1 rounded-md border border-input bg-background px-3 text-ui focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60">
          <option value="">选择运行</option>
          {runs?.map(r => <option key={r.path} value={r.path}>{r.path} · {r.caseCount} 例 · 已评 {r.progress.completed}/{r.progress.total}</option>)}
        </select>
        {dirty && <p className="text-xs text-muted-foreground">有未保存改动，保存后可切换运行。</p>}
      </div>
      {error && <Alert variant="destructive">{error} <Button size="sm" variant="outline" onClick={() => setAttempt(a => a + 1)}>重新加载</Button></Alert>}
      {!error && !runs && <p className="text-sm text-muted-foreground">正在读取运行列表…</p>}
      {runs?.length === 0 && <p className="text-sm text-muted-foreground">还没有含盲评包的创作运行。</p>}
      {run && <RatingWorkspace key={run} run={run} onDirtyChange={setDirty} />}
    </div>
  </main></TooltipProvider>;
}
