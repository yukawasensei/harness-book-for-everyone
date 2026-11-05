import { Type, type Static } from "typebox";
import { Value } from "typebox/value";
import { STORY_DURATION_ERROR, STORY_MAX_MINUTES } from "./story.js";

const closed = { additionalProperties: false } as const;
const text = () => Type.String({ minLength: 1, maxLength: 500, pattern: "\\S" });
const short = () => Type.String({ minLength: 1, maxLength: 120, pattern: "\\S" });
const texts = () => Type.Array(text(), { maxItems: 50 });
const source = Type.Union([Type.Literal("user"), Type.Literal("suggested"), Type.Literal("accepted")]);
const optionalSource = () => Type.Optional(source);

/** 来源与值同形；例外数组作为一个整体确认，避免规则与原因来源脱节。 */
export const BriefSchema = Type.Object({
  logline_hint: Type.Optional(text()), genre: text(), audience: text(),
  target_minutes: Type.Number({ exclusiveMinimum: 0, maximum: STORY_MAX_MINUTES }),
  theme: text(), must_include: texts(), avoid: texts(),
  max_locations: Type.Optional(Type.Integer({ minimum: 1 })),
  max_characters: Type.Optional(Type.Integer({ minimum: 1 })),
  visual_style: Type.Optional(Type.Object({
    medium: Type.Optional(short()), palette: Type.Optional(short()),
    lighting: Type.Optional(short()), era: Type.Optional(short()),
    exceptions: Type.Optional(Type.Array(Type.Object({
      target_id: Type.String({ pattern: "^[CPL](0[1-9]|[1-9][0-9])$" }), rule: short(), reason: text(),
    }, closed), { maxItems: 50 })),
  }, closed)),
  sources: Type.Object({
    logline_hint: optionalSource(), genre: source, audience: source, target_minutes: source,
    theme: source, must_include: source, avoid: source,
    max_locations: optionalSource(), max_characters: optionalSource(),
    visual_style: Type.Optional(Type.Object({
      medium: optionalSource(), palette: optionalSource(), lighting: optionalSource(),
      era: optionalSource(), exceptions: optionalSource(),
    }, closed)),
  }, closed),
}, closed);
export type Brief = Static<typeof BriefSchema>;
export const BriefFieldsSchema = Type.Partial(Type.Omit(BriefSchema, ["sources"]));
export const StoredBriefSchema = Type.Object({
  ...BriefFieldsSchema.properties,
  sources: Type.Partial(BriefSchema.properties.sources),
}, closed);
export type StoredBrief = Static<typeof StoredBriefSchema>;

/** 完整度沿用原完整契约的必填项；空数组表示用户明确不设此类约束。 */
export function briefCompleteness(brief?: StoredBrief | null): string[] {
  const labels: Record<string, string> = { genre: "类型", audience: "受众", target_minutes: "目标时长",
    theme: "主题", must_include: "必须包含", avoid: "避免" };
  return (BriefSchema.required ?? []).filter(key => key !== "sources").filter(key => {
    const value = brief?.[key as keyof StoredBrief];
    return value == null || (typeof value === "string" && !value.trim())
      || (typeof value === "number" && (!Number.isFinite(value) || value <= 0));
  }).map(key => labels[key]);
}

/** 不补默认来源、不采信模型自查；错误全部以中文报告。 */
export function validateBrief(value: unknown): asserts value is StoredBrief {
  const errors = Value.Errors(StoredBriefSchema, value);
  if (errors.length) {
    const paths = errors.map(e => e.instancePath || "/");
    if (value && typeof value === "object" && "target_minutes" in value
      && typeof value.target_minutes === "number" && value.target_minutes > STORY_MAX_MINUTES)
      throw new Error(`项目简报不合规：${STORY_DURATION_ERROR}`);
    const label = paths.some(p => p.includes("sources")) ? "字段来源须为 user、suggested 或 accepted"
      : paths.some(p => p.includes("target_id")) ? "例外目标编号须为 C/P/L 加 01–99"
      : paths.some(p => /max_locations|max_characters/.test(p)) ? "制作规模须为正整数"
      : "请检查字段类型、文本长度、目标时长及未知字段";
    throw new Error(`项目简报不合规：${label}（${paths.join("、")}）`);
  }
  const brief = value as StoredBrief;
  const match = (values: object, sources: object) => {
    const keys = new Set([...Object.keys(values), ...Object.keys(sources)]);
    for (const key of keys) if (!Object.hasOwn(values, key) || !Object.hasOwn(sources, key)
      || (values as Record<string, unknown>)[key] === undefined
      || (sources as Record<string, unknown>)[key] === undefined)
      throw new Error(`项目简报字段 ${key} 的值与来源必须一一对应`);
  };
  const { sources, visual_style, ...fields } = brief;
  const { visual_style: styleSources, ...fieldSources } = sources;
  match(fields, fieldSources);
  if ((visual_style === undefined) !== (styleSources === undefined)) throw new Error("项目简报视觉风格的值与来源必须一一对应");
  match(visual_style ?? {}, styleSources ?? {});
}
