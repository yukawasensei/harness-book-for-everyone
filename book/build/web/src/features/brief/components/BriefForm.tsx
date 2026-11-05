import { useState } from "react";
import type { Brief } from "@contracts";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { BRIEF_GROUPS, fieldsInGroup, type BriefFieldKey, type BriefFieldMeta } from "../lib/fields";
import {
  addException, addStringListItem, removeException, removeStringListItem,
  updateException, updateStringListItem,
} from "../lib/draft";
import { acceptSuggestion, sourceOf } from "../lib/source";
import { BriefFieldRow } from "./BriefFieldRow";
import { BriefGroup } from "./BriefGroup";

/** 默认展示的常用项；其余收进「更多设置」。 */
const PRIMARY_KEYS: ReadonlySet<BriefFieldKey> = new Set(["genre", "target_minutes", "must_include"]);

function setTop(brief: Brief, key: "logline_hint" | "genre" | "audience" | "theme", value: string): Brief {
  return { ...brief, [key]: value, sources: { ...brief.sources, [key]: brief.sources[key] ?? "user" } };
}

function setNumber(brief: Brief, key: "target_minutes" | "max_locations" | "max_characters", raw: string): Brief {
  if (raw.trim() === "" && key !== "target_minutes") {
    const next = { ...brief };
    delete next[key];
    const sources = { ...brief.sources };
    delete sources[key];
    return { ...next, sources };
  }
  const num = Number(raw);
  return {
    ...brief,
    [key]: Number.isFinite(num) ? num : brief[key],
    sources: { ...brief.sources, [key]: brief.sources[key] ?? "user" },
  };
}

function setStyleText(brief: Brief, key: "medium" | "palette" | "lighting" | "era", value: string): Brief {
  return {
    ...brief,
    visual_style: { ...brief.visual_style, [key]: value },
    sources: {
      ...brief.sources,
      visual_style: { ...brief.sources.visual_style, [key]: brief.sources.visual_style?.[key] ?? "user" },
    },
  };
}

function AcceptButton({ brief, field, onChange }: {
  brief: Brief; field: BriefFieldMeta; onChange: (next: Brief) => void;
}) {
  if (sourceOf(brief, field) !== "suggested") return null;
  return (
    <Button type="button" size="sm" variant="outline" className="h-6 text-2xs"
      onClick={() => onChange(acceptSuggestion(brief, field.key))}>
      接受
    </Button>
  );
}

function StringListEditor({ brief, fieldKey, onChange }: {
  brief: Brief; fieldKey: "must_include" | "avoid"; onChange: (next: Brief) => void;
}) {
  return (
    <div className="space-y-1.5">
      {brief[fieldKey].map((item, index) => (
        <div key={index} className="flex items-center gap-1.5">
          <Input value={item} aria-label={`${fieldKey}-${index}`}
            onChange={e => onChange(updateStringListItem(brief, fieldKey, index, e.target.value))}
            className="h-8 text-sm" />
          <Button type="button" size="sm" variant="ghost" aria-label="删除一行"
            className="size-8 p-0 shrink-0"
            onClick={() => onChange(removeStringListItem(brief, fieldKey, index))}>
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      ))}
      <Button type="button" size="sm" variant="outline" className="gap-1 text-xs"
        onClick={() => onChange(addStringListItem(brief, fieldKey))}>
        <Plus className="size-3.5" />添加
      </Button>
    </div>
  );
}

function ExceptionsEditor({ brief, onChange }: { brief: Brief; onChange: (next: Brief) => void }) {
  const list = brief.visual_style?.exceptions ?? [];
  return (
    <div className="space-y-2">
      {list.map((item, index) => (
        <div key={index} className="border-border/60 space-y-1.5 rounded-md border p-2">
          <div className="flex items-center gap-1.5">
            <Input value={item.target_id} aria-label={`例外目标-${index}`} className="h-8 font-mono text-xs"
              onChange={e => onChange(updateException(brief, index, { target_id: e.target.value }))} />
            <Button type="button" size="sm" variant="ghost" aria-label="删除例外"
              className="size-8 p-0 shrink-0"
              onClick={() => onChange(removeException(brief, index))}>
              <Trash2 className="size-3.5" />
            </Button>
          </div>
          <Input value={item.rule} aria-label={`例外规则-${index}`} placeholder="规则" className="h-8 text-sm"
            onChange={e => onChange(updateException(brief, index, { rule: e.target.value }))} />
          <Textarea value={item.reason} aria-label={`例外原因-${index}`} placeholder="原因" className="min-h-16 text-sm"
            onChange={e => onChange(updateException(brief, index, { reason: e.target.value }))} />
        </div>
      ))}
      <Button type="button" size="sm" variant="outline" className="gap-1 text-xs"
        onClick={() => onChange(addException(brief))}>
        <Plus className="size-3.5" />添加例外
      </Button>
    </div>
  );
}

function FieldEditor({ brief, field, onChange }: {
  brief: Brief; field: BriefFieldMeta; onChange: (next: Brief) => void;
}) {
  const action = <AcceptButton brief={brief} field={field} onChange={onChange} />;
  if (field.kind === "string-list") {
    return (
      <BriefFieldRow label={field.label} source={sourceOf(brief, field)} action={action}>
        <StringListEditor brief={brief} fieldKey={field.key as "must_include" | "avoid"} onChange={onChange} />
      </BriefFieldRow>
    );
  }
  if (field.kind === "exceptions") {
    return (
      <BriefFieldRow label={field.label} source={sourceOf(brief, field)} action={action}>
        <ExceptionsEditor brief={brief} onChange={onChange} />
      </BriefFieldRow>
    );
  }
  if (field.kind === "number") {
    const key = field.key as "target_minutes" | "max_locations" | "max_characters";
    return (
      <BriefFieldRow label={field.label} source={sourceOf(brief, field)} action={action}>
        <Input type="number" className="h-8 text-sm max-w-40" value={brief[key] ?? ""}
          onChange={e => onChange(setNumber(brief, key, e.target.value))} />
      </BriefFieldRow>
    );
  }
  if (field.style) {
    const key = field.key as "medium" | "palette" | "lighting" | "era";
    return (
      <BriefFieldRow label={field.label} source={sourceOf(brief, field)} action={action}>
        <Input className="h-8 text-sm" value={brief.visual_style?.[key] ?? ""}
          onChange={e => onChange(setStyleText(brief, key, e.target.value))} />
      </BriefFieldRow>
    );
  }
  const key = field.key as "logline_hint" | "genre" | "audience" | "theme";
  const Control = key === "logline_hint" || key === "theme" ? Textarea : Input;
  return (
    <BriefFieldRow label={field.label} source={sourceOf(brief, field)} action={action}>
      <Control className={key === "logline_hint" || key === "theme" ? "min-h-16 text-sm" : "h-8 text-sm"}
        value={(brief[key] as string | undefined) ?? ""}
        onChange={e => onChange(setTop(brief, key, e.target.value))} />
    </BriefFieldRow>
  );
}

function renderFields(brief: Brief, fields: BriefFieldMeta[], onChange: (next: Brief) => void) {
  return fields.map(field => (
    <FieldEditor key={field.key} brief={brief} field={field} onChange={onChange} />
  ));
}

/** 简报表单：常用项默认展开，制作规模／风格／例外等收进更多设置。 */
export function BriefForm({ value, onChange }: { value: Brief; onChange: (next: Brief) => void }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const primary = fieldsInGroup("creative").filter(f => PRIMARY_KEYS.has(f.key));
  const moreCreative = fieldsInGroup("creative").filter(f => !PRIMARY_KEYS.has(f.key));
  return (
    <div className="space-y-6 p-4">
      <BriefGroup title="创作">{renderFields(value, primary, onChange)}</BriefGroup>
      <Collapsible open={moreOpen} onOpenChange={setMoreOpen}>
        <CollapsibleTrigger asChild>
          <button type="button"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs transition-colors cursor-pointer select-none">
            <span>更多设置</span>
            <ChevronDown className={cn(
              "size-3.5 text-muted-foreground/60 shrink-0 transition-transform duration-moderate ease-fluid",
              moreOpen && "rotate-180",
            )} />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="mt-4 space-y-6">
            {moreCreative.length > 0 && (
              <BriefGroup title="创作补充">{renderFields(value, moreCreative, onChange)}</BriefGroup>
            )}
            {BRIEF_GROUPS.filter(g => g.id !== "creative").map(group => (
              <BriefGroup key={group.id} title={group.label}>
                {renderFields(value, fieldsInGroup(group.id), onChange)}
              </BriefGroup>
            ))}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
