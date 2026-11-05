import type { Brief } from "@contracts";

/**
 * 服务端 StoredBrief 可缺省 must_include / avoid / audience 等；
 * 读入后归一成可安全 .map/.filter 与表单编辑的 Brief 形状。
 * 不补 sources 缺省项；可选文本缺省保持 undefined。
 */
export function normalizeBrief(raw: Brief | Record<string, unknown>): Brief {
  const input = (raw && typeof raw === "object" ? raw : {}) as Partial<Brief>;
  const sources = { ...(input.sources ?? {}) } as Brief["sources"];

  const next: Brief = {
    genre: typeof input.genre === "string" ? input.genre : "",
    audience: typeof input.audience === "string" ? input.audience : "",
    target_minutes:
      typeof input.target_minutes === "number" && Number.isFinite(input.target_minutes)
        ? input.target_minutes
        : 3,
    theme: typeof input.theme === "string" ? input.theme : "",
    must_include: Array.isArray(input.must_include) ? [...input.must_include] : [],
    avoid: Array.isArray(input.avoid) ? [...input.avoid] : [],
    sources,
  };

  if (typeof input.logline_hint === "string") next.logline_hint = input.logline_hint;
  if (typeof input.max_locations === "number") next.max_locations = input.max_locations;
  if (typeof input.max_characters === "number") next.max_characters = input.max_characters;

  if (input.visual_style && typeof input.visual_style === "object") {
    const style = { ...input.visual_style };
    if (Array.isArray(style.exceptions)) style.exceptions = [...style.exceptions];
    next.visual_style = style;
  }

  return next;
}
