/** 简报字段元数据：标签、分组、控件类型集中在此，不在 JSX 散写。 */

export type BriefGroupId = "creative" | "scale" | "visual" | "exceptions";

export type BriefFieldKind = "text" | "number" | "string-list" | "exceptions";

export type BriefFieldKey =
  | "logline_hint"
  | "genre"
  | "audience"
  | "theme"
  | "target_minutes"
  | "must_include"
  | "avoid"
  | "max_locations"
  | "max_characters"
  | "medium"
  | "palette"
  | "lighting"
  | "era"
  | "exceptions";

export type BriefFieldMeta = {
  key: BriefFieldKey;
  label: string;
  group: BriefGroupId;
  kind: BriefFieldKind;
  /** 位于 visual_style 下 */
  style?: boolean;
  optional?: boolean;
};

export const BRIEF_GROUPS: ReadonlyArray<{ id: BriefGroupId; label: string }> = [
  { id: "creative", label: "创作" },
  { id: "scale", label: "制作规模" },
  { id: "visual", label: "视觉风格" },
  { id: "exceptions", label: "例外" },
];

export const BRIEF_FIELDS: ReadonlyArray<BriefFieldMeta> = [
  { key: "logline_hint", label: "一句话冲突提示", group: "creative", kind: "text", optional: true },
  { key: "genre", label: "类型", group: "creative", kind: "text" },
  { key: "audience", label: "受众", group: "creative", kind: "text" },
  { key: "theme", label: "主题", group: "creative", kind: "text" },
  { key: "target_minutes", label: "目标时长（分钟）", group: "creative", kind: "number" },
  { key: "must_include", label: "必须包含", group: "creative", kind: "string-list" },
  { key: "avoid", label: "避免", group: "creative", kind: "string-list" },
  { key: "max_locations", label: "最多场景数", group: "scale", kind: "number", optional: true },
  { key: "max_characters", label: "最多角色数", group: "scale", kind: "number", optional: true },
  { key: "medium", label: "媒介", group: "visual", kind: "text", style: true, optional: true },
  { key: "palette", label: "色板", group: "visual", kind: "text", style: true, optional: true },
  { key: "lighting", label: "光线", group: "visual", kind: "text", style: true, optional: true },
  { key: "era", label: "时代", group: "visual", kind: "text", style: true, optional: true },
  { key: "exceptions", label: "例外规则", group: "exceptions", kind: "exceptions", style: true, optional: true },
];

export function fieldsInGroup(group: BriefGroupId): BriefFieldMeta[] {
  return BRIEF_FIELDS.filter(field => field.group === group);
}
