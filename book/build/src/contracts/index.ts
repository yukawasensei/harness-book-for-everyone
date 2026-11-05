import { validateBibleStructure } from "./bible-validation.js";
export { validateBibleCoverage } from "./bible-validation.js";
import { StorySchema, validateStory } from "./story.js";
export { StorySchema, validateStory, type Story } from "./story.js";
export { BriefSchema, validateBrief, type Brief } from "./brief.js";
import { Type, type Static } from "typebox";
import { Value } from "typebox/value";
import { SHOT_DURATION_LIMITS, SHOT_PURPOSE_MAX_LENGTH } from "./shot-rules.js";

export const STAGES = ["story", "script", "bible", "board"] as const;
export type Stage = typeof STAGES[number];

const text = () => Type.String({ minLength: 1, pattern: "\\S" });
const closed = { additionalProperties: false } as const;
const id = (prefix: string) => Type.String({ pattern: `^${prefix}[0-9]{2}$` });
const sceneId = () => id("S");
const shotId = () => Type.String({ pattern: "^S[0-9]{2}-[0-9]{2}$" });
const settingId = () => Type.String({ pattern: "^[CPL][0-9]{2}$" });
const ids = (prefix: string) => Type.Array(id(prefix), { uniqueItems: true });

const LineSchema = Type.Union([
  Type.Object({ kind: Type.Literal("action"), text: text() }, closed),
  Type.Object({ kind: Type.Literal("dialogue"), character: text(), text: text() }, closed),
]);
export const SceneSchema = Type.Object({
  scene_id: sceneId(), heading: text(), summary: text(),
  lines: Type.Array(LineSchema, { minItems: 1 }),
}, closed);
export type Scene = Static<typeof SceneSchema>;
export const ScriptSchema = Type.Object({
  scenes: Type.Array(SceneSchema, { minItems: 1 }),
}, closed);

/** 单场 schema 与业务规则同时在可信边界检查，不依赖模型自查。 */
export function validateScene(value: unknown): asserts value is Scene {
  const errors = Value.Errors(SceneSchema, value);
  if (errors.length) throw new Error(`scene schema 不合规：${errors.map(e => `${e.instancePath || "/"} ${e.message}`).join("; ")}`);
  const scene = value as Scene;
  for (const line of scene.lines) {
    if (line.kind === "dialogue" && !("character" in line && typeof line.character === "string" && line.character.trim())) {
      throw new Error(`${scene.scene_id} dialogue 必须有 character`);
    }
    if (line.kind === "action" && "character" in line) throw new Error(`${scene.scene_id} action 不得有 character`);
  }
}

export function validateScriptStructure(script: { scenes: Scene[] }): void {
  script.scenes.forEach((scene, index) => {
    validateScene(scene);
    const expected = `S${String(index + 1).padStart(2, "0")}`;
    if (scene.scene_id !== expected) throw new Error(`script 场号必须从 S01 连续；位置 ${index + 1} 应为 ${expected}，收到 ${scene.scene_id}；请补齐或重排场号，重交后再 finalize`);
  });
}

const bibleId = (prefix: string) => Type.String({ pattern: `^${prefix}(0[1-9]|[1-9][0-9])$` });
const appearsIn = () => Type.Array(sceneId(), { minItems: 1, uniqueItems: true });
export const FIXED_DESCRIPTION_LIMITS = { min: 12, max: 160 } as const;
export const PLOT_WORDS = ["走进", "拿起", "放下", "转身", "追赶", "争吵", "说道", "问道", "回答", "决定", "冲向", "递给"] as const;

export const BibleSchema = Type.Object({
  characters: Type.Array(Type.Object({
    id: bibleId("C"), name: text(), aliases: Type.Optional(Type.Array(text(), { uniqueItems: true })),
    role: text(), appearance: text(), personality: text(), appears_in: appearsIn(),
  }, closed), { minItems: 1 }),
  props: Type.Array(Type.Object({ id: bibleId("P"), name: text(), description: text(), appears_in: appearsIn() }, closed)),
  locations: Type.Array(Type.Object({ id: bibleId("L"), name: text(), description: text(), appears_in: appearsIn() }, closed), { minItems: 1 }),
}, closed);
export type Bible = Static<typeof BibleSchema>;

export const SHOT_SIZES = ["远景", "全景", "中景", "近景", "特写"] as const;
export const ShotSchema = Type.Object({
  shot_id: shotId(), scene_id: sceneId(), location_id: id("L"),
  character_ids: ids("C"), prop_ids: ids("P"),
  shot_size: Type.Union(SHOT_SIZES.map(size => Type.Literal(size))),
  purpose: Type.String({ minLength: 1, maxLength: SHOT_PURPOSE_MAX_LENGTH, pattern: "\\S" }),
  camera: text(), action: text(), dialogue: Type.Optional(text()),
  duration_s: Type.Number({ minimum: SHOT_DURATION_LIMITS.min, maximum: SHOT_DURATION_LIMITS.max }),
}, closed);
export type Shot = Static<typeof ShotSchema>;
/** 历史镜头允许缺创作理由；新输入仍由 ShotSchema 强制要求。 */
export type StoredShot = Omit<Shot, "purpose"> & { purpose?: string };
export { dialogueSpeakers, validateStoryboardReferences, storyboardWarnings, STORYBOARD_DURATION_TOLERANCE } from "./storyboard-validation.js";

export const ShotPromptInputSchema = Type.Object({ shot_id: shotId(), shot_part: text() }, closed);
export type ShotPromptInput = Static<typeof ShotPromptInputSchema>;

/** 与阶段键无关的单镜拼装结果。 */
export const ShotPromptSchema = Type.Object({
  ...ShotPromptInputSchema.properties,
  injected_ids: Type.Array(settingId(), { minItems: 1, uniqueItems: true }),
  final_prompt: text(),
}, closed);
export type ShotPrompt = Static<typeof ShotPromptSchema>;
export const BOARD_ASSEMBLY_TEMPLATE = "shot-v2" as const;
export const BoardShotInputSchema = Type.Object({
  ...ShotSchema.properties,
  // 长度由 validateShotPart 按 trim 后的 Unicode 码点统一检查。
  shot_part: text(),
}, closed);
export type BoardShotInput = Static<typeof BoardShotInputSchema>;
export const BoardSceneInputSchema = Type.Object({
  scene_id: sceneId(), shots: Type.Array(BoardShotInputSchema, { minItems: 1 }),
}, closed);
export type BoardSceneInput = Static<typeof BoardSceneInputSchema>;
export const BoardInputSchema = Type.Object({
  shots: Type.Array(BoardShotInputSchema, { minItems: 1 }),
}, closed);
export type BoardInput = Static<typeof BoardInputSchema>;
export const BoardShotSchema = Type.Object({
  ...BoardShotInputSchema.properties, ...ShotPromptSchema.properties,
  purpose: Type.Optional(ShotSchema.properties.purpose),
}, closed);
export type BoardShot = Static<typeof BoardShotSchema>;
export const BoardSchema = Type.Object({
  assembly_template: Type.Union([Type.Literal("shot-v1"), Type.Literal(BOARD_ASSEMBLY_TEMPLATE)]),
  shots: Type.Array(BoardShotSchema, { minItems: 1 }),
}, closed);
export type Board = Static<typeof BoardSchema>;

export { assembleBoard, validateBoard, validateBoardSceneInput } from "./board.js";

export const schemas = {
  story: StorySchema, script: ScriptSchema,
  bible: BibleSchema, board: BoardSchema,
} as const;
export type Artifacts = { [S in Stage]: Static<typeof schemas[S]> };

export const SceneChangesSchema = Type.Object({
  revise_from: Type.Union([Type.Integer({ minimum: 1 }), Type.Null()]),
  resubmitted: Type.Array(sceneId(), { uniqueItems: true }),
  reused: Type.Array(sceneId(), { uniqueItems: true }),
  removed: Type.Array(sceneId(), { uniqueItems: true }),
}, closed);
export type SceneChanges = Static<typeof SceneChangesSchema>;
export interface VersionMetadata { revision: SceneChanges }

export function validateVersionMetadata(value: VersionMetadata): void {
  if (!Value.Check(Type.Object({ revision: SceneChangesSchema }, closed), value)) throw new Error("版本修改记录不合规");
}

export function parseStage(value: string): Stage {
  if (!(STAGES as readonly string[]).includes(value)) throw new Error(`未知阶段 ${value}；可用：${STAGES.join(", ")}`);
  return value as Stage;
}

/** 不做类型转换或默认值填充：输入不合规时，保持磁盘原样。 */
export function validateArtifact<S extends Stage>(stage: S, value: unknown): asserts value is Artifacts[S] {
  if (stage === "story") { validateStory(value); return; }
  if (stage === "bible" && value && typeof value === "object") {
    for (const group of ["characters", "props", "locations"] as const) {
      const entries = (value as Record<string, unknown>)[group];
      if (Array.isArray(entries) && entries.some(entry => entry && typeof entry === "object" && !("appears_in" in entry))) {
        throw new Error("设定集缺少出场场次 appears_in，请从采用剧本重新抽取；旧文件不会自动迁移或覆盖");
      }
    }
  }
  const errors = Value.Errors(schemas[stage], value);
  if (errors.length) {
    throw new Error(`${stage} schema 不合规：${errors.map(e => `${e.instancePath || "/"} ${e.message}`).join("; ")}`);
  }
  if (stage === "script") validateScriptStructure(value as Artifacts["script"]);
  if (stage === "bible") validateBibleStructure(value as Artifacts["bible"]);
}
