import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

const closed = { additionalProperties: false } as const;
const text = () => Type.String({ minLength: 1, maxLength: 1000, pattern: "\\S" });
export const DirectionSetSchema = Type.Object({
  options: Type.Array(Type.Object({
    option_id: Type.Union([Type.Literal("D1"), Type.Literal("D2"), Type.Literal("D3")]),
    title: text(), logline: text(), protagonist_choice: text(), ending: text(), brief_fit: text(), risk: text(),
  }, closed), { minItems: 2, maxItems: 3 }),
}, closed);
export type DirectionSet = Static<typeof DirectionSetSchema>;

export function validateDirectionSet(value: unknown): asserts value is DirectionSet {
  const errors = Value.Errors(DirectionSetSchema, value);
  if (errors.length) throw new Error(`故事方向不合规：须有 2–3 项，填写全部必填文本且不得添加未知字段（${errors.map(e => e.instancePath || "/").join("、")}）`);
  const { options } = value as DirectionSet;
  if (new Set(options.map(o => o.option_id)).size !== options.length) throw new Error("故事方向编号不得重复");
  if (new Set(options.map(o => o.logline)).size !== options.length) throw new Error("故事方向的一句话冲突不得重复");
}

export const DirectionSelectionSchema = Type.Union([
  Type.Object({ option_id: Type.String({ pattern: "^D[1-3]$" }), note: Type.Optional(text()) }, closed),
  Type.Object({ skip: Type.Literal(true), note: Type.Optional(text()) }, closed),
]);
export type DirectionSelection = Static<typeof DirectionSelectionSchema>;
export function validateDirectionSelection(value: unknown): asserts value is DirectionSelection {
  if (!Value.Check(DirectionSelectionSchema, value)) throw new Error("方向选择须为 option_id 或 skip: true，可附最多 1000 字的非空 note，不能混用或添加未知字段");
}
