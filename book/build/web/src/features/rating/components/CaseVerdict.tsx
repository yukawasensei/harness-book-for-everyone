import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { missingReasons, type RatingRow } from '../lib/model';
export function CaseVerdict({ row, onChange }: { row: RatingRow; onChange: (row: RatingRow) => void }) {
  const errors = missingReasons(row);
  return <div className="grid gap-5 border-t border-border pt-4 sm:grid-cols-2">
    <section className="space-y-3" aria-label="约束遵守">
      <h3 className="text-sm font-semibold">约束遵守</h3>
      {(['A', 'B'] as const).map(side => <div key={side} role="group" aria-label={`${side} 约束遵守`} className="flex flex-wrap items-center gap-1">
        <span className="mr-2 text-xs font-medium">{side}</span>
        {([['pass', '通过'], ['fail', '不通过'], [null, '未评']] as const).map(([value, label]) => <Button key={label} size="sm"
          aria-pressed={row.constraints[side] === value} variant={row.constraints[side] === value ? 'secondary' : 'outline'}
          onClick={() => onChange({ ...row, constraints: { ...row.constraints, [side]: value } })}>{label}</Button>)}
      </div>)}
      <label htmlFor={`${row.id}-constraints`} className="block text-xs">约束理由（分别注明 A / B 的证据）</label>
      <Textarea id={`${row.id}-constraints`} value={row.constraints.reason} aria-invalid={errors.includes('constraints')}
        onChange={event => onChange({ ...row, constraints: { ...row.constraints, reason: event.target.value } })} />
      {errors.includes('constraints') && <p className="text-xs text-destructive">已选约束结果，请填写理由。</p>}
    </section>
    <section className="space-y-3" aria-label="本例偏好">
      <h3 className="text-sm font-semibold">本例偏好</h3>
      <div className="flex flex-wrap gap-1" role="group" aria-label="偏好选择">
        {(['A', 'B', '相同', null] as const).map(value => <Button key={value ?? '未评'} size="sm" aria-pressed={row.preference === value}
          variant={row.preference === value ? 'secondary' : 'outline'} onClick={() => onChange({ ...row, preference: value })}>{value ?? '未评'}</Button>)}
      </div>
      <label htmlFor={`${row.id}-preference`} className="block text-xs">偏好理由</label>
      <Textarea id={`${row.id}-preference`} value={row.reason} aria-invalid={errors.includes('preference')}
        onChange={event => onChange({ ...row, reason: event.target.value })} />
      {errors.includes('preference') && <p className="text-xs text-destructive">已选偏好，请填写理由。</p>}
    </section>
  </div>;
}
