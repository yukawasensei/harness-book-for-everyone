import type { Brief } from "@contracts";
import type { BriefFieldKey, BriefFieldMeta } from "./fields";

export type BriefSource = "user" | "suggested" | "accepted";

export const SOURCE_LABELS: Record<BriefSource, string> = {
  user: "用户",
  suggested: "建议·未确认",
  accepted: "已接受",
};

/** 只有 user / accepted 会进入下游生成；suggested 不会。 */
export function entersGeneration(source: BriefSource | undefined): boolean {
  return source === "user" || source === "accepted";
}

export function sourceOf(brief: Brief, field: BriefFieldMeta): BriefSource | undefined {
  if (field.style) return brief.sources.visual_style?.[field.key as keyof NonNullable<Brief["sources"]["visual_style"]>];
  return brief.sources[field.key as keyof Omit<Brief["sources"], "visual_style">] as BriefSource | undefined;
}

export function sourceBadgeVariant(source: BriefSource): "secondary" | "warning" | "success" {
  if (source === "suggested") return "warning";
  if (source === "accepted") return "success";
  return "secondary";
}

/** 将 suggested 字段一键改为 accepted。 */
export function acceptSuggestion(brief: Brief, key: BriefFieldKey): Brief {
  const field = { key, style: ["medium", "palette", "lighting", "era", "exceptions"].includes(key) };
  if (field.style) {
    const current = brief.sources.visual_style?.[key as keyof NonNullable<Brief["sources"]["visual_style"]>];
    if (current !== "suggested") return brief;
    return {
      ...brief,
      sources: {
        ...brief.sources,
        visual_style: { ...brief.sources.visual_style, [key]: "accepted" },
      },
    };
  }
  const current = brief.sources[key as keyof Omit<Brief["sources"], "visual_style">];
  if (current !== "suggested") return brief;
  return { ...brief, sources: { ...brief.sources, [key]: "accepted" } };
}
