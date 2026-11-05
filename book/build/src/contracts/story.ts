import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

export const STORY_MAX_MINUTES = 15;
export const STORY_DURATION_ERROR = "故事目标时长不能超过 15 分钟；请缩短为 15 分钟以内的短片";
const text = () => Type.String({ minLength: 1, pattern: "\\S" });
const closed = { additionalProperties: false } as const;

/** 故事一次提交、一次审阅；版本与采用状态属于项目元数据。 */
export const StorySchema = Type.Object({
  title: text(), logline: text(), genre: text(), audience: text(),
  target_minutes: Type.Number({ exclusiveMinimum: 0, maximum: STORY_MAX_MINUTES }),
  beats: Type.Array(text(), { minItems: 4, maxItems: 4 }), tone: text(),
}, closed);
export type Story = Static<typeof StorySchema>;

export function validateStory(value: unknown): asserts value is Story {
  const errors = Value.Errors(StorySchema, value);
  if (errors.length && value && typeof value === "object" && "target_minutes" in value
    && typeof value.target_minutes === "number" && value.target_minutes > STORY_MAX_MINUTES)
    throw new Error(`story schema 不合规：${STORY_DURATION_ERROR}`);
  if (errors.length) throw new Error(`story schema 不合规：${errors.map(e => `${e.instancePath || "/"} ${e.message}`).join("; ")}`);
}

