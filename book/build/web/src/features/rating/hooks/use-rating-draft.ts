import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { acknowledged, runEndpoint, ratingError, type RatingDocument, type RatingRow, type SaveState } from '../lib/model';
import { createSaveQueue } from '../lib/save-queue';
export function useRatingDraft(run: string, initial: RatingDocument) {
  const [document, setDocument] = useState(initial);
  const payload = JSON.stringify(document);
  const [saved, setSaved] = useState(payload);
  const [state, setState] = useState<SaveState>('saved');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const latest = useRef(payload); latest.current = payload;
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const persist = useMemo(() => createSaveQueue(async snapshot => {
    if (mounted.current) { setState('saving'); setBusy(true); setError(''); }
    try {
      await api(runEndpoint(run) + '/ratings', JSON.parse(snapshot), undefined, 'PUT');
      if (mounted.current) { setSaved(snapshot); setState(acknowledged(snapshot, latest.current) ? 'saved' : 'pending'); }
    } catch (err) {
      if (mounted.current) { setState('error'); setError(ratingError(err)); }
    } finally { if (mounted.current) setBusy(false); }
  }), [run]);
  const unsaved = payload !== saved;
  const dirty = unsaved || busy;
  useEffect(() => {
    if (!unsaved) return;
    setState('pending'); setError('');
    const timer = setTimeout(() => { void persist(payload); }, 1000);
    return () => clearTimeout(timer);
  }, [payload, unsaved, persist]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  function update(row: RatingRow) { setDocument(current => ({ ...current, cases: current.cases.map(r => r.id === row.id ? row : r) })); }
  return { document, update, dirty, state: dirty ? state : 'saved' as SaveState, error, retry: () => { void persist(payload); } };
}
