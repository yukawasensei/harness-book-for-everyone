import { inputBlock } from "./input-block.js";
import { BriefSchema, type StoredBrief as Brief } from "./brief.js";

const confirmed = (source: unknown) => source === "user" || source === "accepted";
export const STYLE_FIELDS = ["medium", "palette", "lighting", "era", "exceptions"] as const;

/** 固定字段次序，只投影明确/已接受的值；建议与来源元数据不进入生成输入。 */
export function briefInput(brief?: Brief | null): Partial<Omit<Brief, "sources">> {
  if (!brief) return {};
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(BriefSchema.properties) as (keyof Brief)[]) {
    if (key === "sources" || key === "visual_style") continue;
    if (confirmed(brief.sources[key])) result[key] = brief[key];
  }
  const style = Object.fromEntries(STYLE_FIELDS.filter(key => confirmed(brief.sources.visual_style?.[key]))
    .map(key => [key, brief.visual_style?.[key]]));
  if (Object.keys(style).length) result.visual_style = style;
  return result;
}

export function briefBlock(brief: Brief | null, version: number | null): string {
  return brief ? inputBlock(`项目简报 v${version}`, briefInput(brief), "项目简报") : "";
}
