import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { runEndpoint, ratingError, type BlindData } from '../lib/model';
import { LoadedWorkspace } from './LoadedWorkspace';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
export function RatingWorkspace({ run, onDirtyChange }: { run: string; onDirtyChange: (dirty: boolean) => void }) {
  const [data, setData] = useState<BlindData>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setError('');
    void api<BlindData>(runEndpoint(run) + '/blind', undefined, controller.signal).then(setData).catch(err => {
      if (!controller.signal.aborted) setError(ratingError(err));
    });
    return () => controller.abort();
  }, [run, attempt]);
  if (error) return <Alert variant="destructive">{error} <Button variant="outline" size="sm" onClick={() => setAttempt(a => a + 1)}>重新加载</Button></Alert>;
  if (!data) return <p className="text-sm text-muted-foreground">正在读取盲评包…</p>;
  if (!data.cases.length) return <p className="text-sm text-muted-foreground">这个盲评包暂无案例。</p>;
  return <LoadedWorkspace run={run} data={data} onDirtyChange={onDirtyChange} />;
}
