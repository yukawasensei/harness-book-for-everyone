import type { Brief, Bible } from "@contracts";
import { AlertTriangle } from "lucide-react";
import { BRIEF_GROUPS, fieldsInGroup, type BriefFieldMeta } from "../lib/fields";
import { sourceOf } from "../lib/source";
import { formatExceptionTarget, resolveExceptionTarget } from "../lib/resolve-target";
import { BriefFieldRow } from "./BriefFieldRow";
import { BriefGroup } from "./BriefGroup";

function fieldValue(brief: Brief, field: BriefFieldMeta): string {
  if (field.style) {
    const style = brief.visual_style;
    if (!style) return "—";
    if (field.key === "exceptions") {
      const list = style.exceptions ?? [];
      return list.length ? `${list.length} 条` : "—";
    }
    const value = style[field.key as keyof typeof style];
    return typeof value === "string" && value ? value : "—";
  }
  const value = brief[field.key as keyof Brief];
  if (Array.isArray(value)) return value.length ? value.join("、") : "—";
  if (value == null || value === "") return "—";
  return String(value);
}

function isFieldPresent(brief: Brief, field: BriefFieldMeta): boolean {
  if (field.style) {
    const style = brief.visual_style;
    if (!style) return false;
    if (field.key === "exceptions") {
      const list = style.exceptions ?? [];
      return list.length > 0;
    }
    const value = style[field.key as keyof typeof style];
    return typeof value === "string" && value.trim() !== "";
  }
  const value = brief[field.key as keyof Brief];
  if (Array.isArray(value)) return value.length > 0 && value.some(v => typeof v === "string" && v.trim() !== "");
  if (value == null || value === "") return false;
  return true;
}

function ExceptionsView({ brief, bible }: { brief: Brief; bible?: Bible | null }) {
  const list = brief.visual_style?.exceptions ?? [];
  if (!list.length) return <p className="text-muted-foreground text-sm">—</p>;
  return (
    <ul className="space-y-2">
      {list.map((item, index) => {
        const resolved = resolveExceptionTarget(bible, item.target_id);
        return (
          <li key={`${item.target_id}-${index}`} className="border-border/60 bg-muted/20 rounded-md border p-2 text-sm">
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
              <span>{formatExceptionTarget(resolved)}</span>
              {resolved.missing && (
                <span className="text-warning-text inline-flex items-center gap-0.5 text-xs">
                  <AlertTriangle className="size-3" aria-hidden />
                  设定中未找到
                </span>
              )}
            </div>
            <p className="mt-1">{item.rule}</p>
            <p className="text-muted-foreground text-xs mt-0.5">{item.reason}</p>
          </li>
        );
      })}
    </ul>
  );
}

/** 只读分组展示简报。 */
export function BriefView({ brief, bible, missingRequired = [] }: {
  brief: Brief; bible?: Bible | null; missingRequired?: readonly string[];
}) {
  const hasSuggested = Object.values(brief.sources ?? {}).some(s => s === "suggested");
  return (
    <div className="space-y-5 p-4">
      {hasSuggested && (
        <p className="text-muted-foreground text-xs">标注「建议」的字段在确认前不会进入生成。</p>
      )}
      {missingRequired.length > 0 && (
        <p role="status" className="text-muted-foreground text-sm">未填写：{missingRequired.join("、")}</p>
      )}
      {BRIEF_GROUPS.map(group => {
        const fields = fieldsInGroup(group.id);
        const visibleFields = fields.filter(field => isFieldPresent(brief, field));
        if (visibleFields.length === 0) return null;
        return (
          <BriefGroup key={group.id} title={group.label}>
            {visibleFields.map(field => {
              if (field.key === "exceptions") {
                return (
                  <BriefFieldRow key={field.key} label={field.label} source={sourceOf(brief, field)}>
                    <ExceptionsView brief={brief} bible={bible} />
                  </BriefFieldRow>
                );
              }
              return (
                <BriefFieldRow key={field.key} label={field.label} source={sourceOf(brief, field)}>
                  <p className="text-sm whitespace-pre-wrap">{fieldValue(brief, field)}</p>
                </BriefFieldRow>
              );
            })}
          </BriefGroup>
        );
      })}
    </div>
  );
}
