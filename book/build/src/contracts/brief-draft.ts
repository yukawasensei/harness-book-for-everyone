import { Value } from "typebox/value";
import { Type, type Static } from "typebox";
import { BriefFieldsSchema, validateBrief, type StoredBrief } from "./brief.js";

const text = () => Type.String({ minLength: 1, maxLength: 500, pattern: "\\S" });
export const BriefSuggestionSchema = Type.Object({
  ...BriefFieldsSchema.properties,
  questions: Type.Array(Type.Object({ question: text(),
    options: Type.Array(text(), { minItems: 2, maxItems: 4 }),
    recommended_index: Type.Integer({ minimum: 0, maximum: 3 }),
  }, { additionalProperties: false }), { maxItems: 3 }),
}, { additionalProperties: false });
export type BriefSuggestion = Static<typeof BriefSuggestionSchema>;

export function validateBriefSuggestion(value: unknown): asserts value is BriefSuggestion {
  if (!Value.Check(BriefSuggestionSchema, value)) throw new Error("简报建议不合规：请检查字段、0–3 条问题、每题 2–4 个选项与推荐下标");
  if (value.questions.some(q => q.recommended_index >= q.options.length)) throw new Error("推荐下标必须指向该问题的有效选项");
}

/** 来源由可信代码赋值，模型没有来源写权限；数组整体替换，视觉字段逐个合并。 */
export function mergeBriefSuggestion(current: StoredBrief | null, suggestion: Static<typeof BriefFieldsSchema>): StoredBrief {
  if (current) validateBrief(current);
  if (!Value.Check(BriefFieldsSchema, suggestion)) throw new Error("简报建议字段不合规，不允许 sources 或未知字段");
  const result = structuredClone(current ?? { sources: {} });
  const merge = (values: object, sources: object, proposed: object) => {
    for (const [key, value] of Object.entries(proposed)) {
      const source = (sources as Record<string, unknown>)[key];
      if (source === "user" || source === "accepted") continue;
      Object.assign(values, { [key]: structuredClone(value) });
      Object.assign(sources, { [key]: "suggested" });
    }
  };
  const { visual_style, ...fields } = suggestion;
  merge(result, result.sources, fields);
  if (visual_style) {
    result.visual_style ??= {};
    result.sources.visual_style ??= {};
    merge(result.visual_style, result.sources.visual_style, visual_style);
  }
  validateBrief(result);
  return result;
}
