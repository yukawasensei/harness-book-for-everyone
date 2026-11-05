import { validateBrief, type StoredBrief as Brief } from "./brief.js";
import { briefInput } from "./brief-input.js";
import type { Bible, StoredShot } from "./index.js";

/** 所有已确认例外均须可解析；未确认建议不进入此边界。 */
export function validateBriefTargets(brief: Brief | null | undefined, bible: Bible): void {
  if (!brief) return;
  validateBrief(brief);
  const entries = [...bible.locations, ...bible.characters, ...bible.props];
  for (const exception of briefInput(brief).visual_style?.exceptions ?? []) {
    if (!entries.some(entry => entry.id === exception.target_id)) throw new Error(`简报例外目标 ${exception.target_id} 不存在于采用设定集；请修正编号或先补齐设定`);
  }
}

export function briefStyleLines(brief: Brief | null | undefined, shot: StoredShot, bible: Bible): string[] {
  validateBriefTargets(brief, bible);
  const style = briefInput(brief).visual_style;
  const lines: string[] = [];
  const parts = ([ ["medium", "媒介"], ["palette", "色彩"], ["lighting", "光线"], ["era", "时代"] ] as const)
    .flatMap(([key, label]) => style?.[key] ? [`${label}：${style[key]}`] : []);
  if (parts.length) lines.push(`[风格] ${parts.join("；")}`);
  const ids = [shot.location_id, ...shot.character_ids, ...shot.prop_ids];
  const entries = [...bible.locations, ...bible.characters, ...bible.props];
  for (const exception of style?.exceptions ?? []) {
    if (ids.includes(exception.target_id)) lines.push(`[例外] ${entries.find(e => e.id === exception.target_id)!.name}：${exception.rule}`);
  }
  return lines;
}
