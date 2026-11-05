import type { Stage } from '../../../../../src/contracts/index.js';
import { STAGE_DIMENSIONS } from '../../../../../src/project/ratings.js';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { STAGE_LABELS, updateScore, updateStageReason, missingReasons, type RatingRow, type Side } from '../lib/model';
import { ScoreButtons } from './ScoreButtons';
export function StageScores({ row, side, stage, onChange }: { row: RatingRow; side: Side; stage: Stage; onChange: (row: RatingRow) => void }) {
  const invalid = missingReasons(row).includes(`${side}-${stage}`);
  const label = `${side} ${STAGE_LABELS[stage]}`;
  const id = `${row.id}-${side}-${stage}-reason`;
  return <section className="space-y-3 border-t border-border py-4" aria-label={`${label}评分`}>
    <h3 className="text-sm font-semibold">{STAGE_LABELS[stage]}</h3>
    <div className="grid gap-3 sm:grid-cols-2">
      {STAGE_DIMENSIONS[stage].map(d => <ScoreButtons key={d} dimension={d} value={row[side][stage].scores[d]} label={label}
        onChange={score => onChange(updateScore(row, side, stage, d, score))} />)}
    </div>
    <label htmlFor={id} className="block text-xs font-medium">理由与原文证据</label>
    <Textarea id={id} aria-label={`${label}理由`} aria-invalid={invalid} aria-describedby={invalid ? `${id}-error` : undefined}
      className={cn('min-h-20', invalid && 'border-destructive')} placeholder="引用场号、镜号或原文，说明评分依据"
      value={row[side][stage].reason} onChange={event => onChange(updateStageReason(row, side, stage, event.target.value))} />
    {invalid && <p id={`${id}-error`} className="text-xs text-destructive">已打分，请填写理由并引用具体证据。</p>}
  </section>;
}
