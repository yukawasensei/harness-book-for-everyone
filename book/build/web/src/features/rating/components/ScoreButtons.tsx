import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { SCORE_LABELS, SCORE_ANCHORS, type Dimension } from '../../../../../src/project/ratings.js';
export function ScoreButtons({ dimension, value, label, onChange }: {
  dimension: Dimension; value: number | null | undefined; label: string; onChange: (score: number) => void;
}) {
  return <div className="space-y-1.5">
    <p className="text-xs font-medium">{SCORE_LABELS[dimension]}</p>
    <div className="flex gap-1" role="group" aria-label={`${label} ${SCORE_LABELS[dimension]}`}>
      {[1, 2, 3, 4, 5].map(score => <Tooltip key={score}><TooltipTrigger asChild>
        <Button size="sm" variant={value === score ? 'default' : 'outline'} className="size-8 p-0" aria-pressed={value === score}
          aria-label={`${label} ${SCORE_LABELS[dimension]} ${score}分`} onClick={() => onChange(score)}>{score}</Button>
      </TooltipTrigger><TooltipContent>{score} 分 · {SCORE_ANCHORS[dimension][score - 1]}</TooltipContent></Tooltip>)}
    </div>
    <p className="min-h-8 text-xs text-muted-foreground">{value ? SCORE_ANCHORS[dimension][value - 1] : '未评分；再次点击已选分数可清空'}</p>
  </div>;
}
