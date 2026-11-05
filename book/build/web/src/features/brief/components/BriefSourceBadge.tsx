import { Badge } from "@/components/ui/badge";
import {
  SOURCE_LABELS,
  entersGeneration,
  sourceBadgeVariant,
  type BriefSource,
} from "../lib/source";

/** 字段来源徽标；建议·未确认时附注不会进入生成。 */
export function BriefSourceBadge({ source }: { source: BriefSource | undefined }) {
  if (!source) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <Badge variant={sourceBadgeVariant(source)} className="text-2xs px-1.5 py-0">
        {SOURCE_LABELS[source]}
      </Badge>
      {!entersGeneration(source) && (
        <span className="text-muted-foreground/80 text-2xs">不会进入生成</span>
      )}
    </span>
  );
}
