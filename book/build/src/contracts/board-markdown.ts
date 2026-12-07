import { BOARD_ASSEMBLY_TEMPLATE, SHOT_SIZES, type Board, type BoardShot } from "./index.js";
import { MarkdownError, checkFileId, sections, splitMarkdownSections } from "./markdown-structure.js";

const shotLabels = {
  地点: "location_id", 角色: "character_ids", 道具: "prop_ids", 景别: "shot_size",
  镜头意图: "purpose", 机位: "camera", 时长: "duration_s",
  动作: "action", 对白: "dialogue", 镜头描述: "shot_part",
} as const;

function parseShot(shotId: string, sceneId: string, body: string) {
  const fields = new Map<string, string>();
  let current: string | undefined;
  for (const line of body.split("\n")) {
    if (!line.trim()) continue;
    const item = /^-[ \t]+([^：:]+)[：:][ \t]*(.*)$/.exec(line);
    if (item) {
      const label = item[1].trim();
      if (!Object.hasOwn(shotLabels, label)) throw new MarkdownError(label, `未知镜头字段“${label}”`, shotId);
      current = shotLabels[label as keyof typeof shotLabels];
      if (fields.has(current)) throw new MarkdownError(current, `重复填写“${label}”`, shotId);
      fields.set(current, item[2].trim());
    } else if (current && /^[ \t]/.test(line)) {
      fields.set(current, `${fields.get(current)}\n${line.trim()}`.trim());
    } else {
      throw new MarkdownError(current ?? "shots", "镜头字段须写成 - 字段：值，续行须缩进", shotId);
    }
  }
  const ids = (value: string) => value === "[]" || !value ? [] : value.split(/[,，、]/).map(id => id.trim());
  const values = Object.fromEntries([...fields].map(([key, value]) => [
    key,
    key === "duration_s" ? Number(value) : ["character_ids", "prop_ids"].includes(key) ? ids(value) : value,
  ]));
  return { ...values, scene_id: sceneId, shot_id: shotId };
}

export function parseBoardSceneDocument(
  { frontmatter, body }: { frontmatter: Record<string, unknown>; body: string },
  sceneId: string,
) {
  checkFileId(frontmatter.scene_id, sceneId, "scene_id");
  for (const field of Object.keys(frontmatter)) {
    if (field !== "scene_id") throw new MarkdownError(field, "分镜 YAML 只填写 scene_id；镜头字段写在正文标题下");
  }
  const shots = [...sections(body.trim(), "##", "shots")].map(([shotId, content]) => parseShot(shotId, sceneId, content));
  return { scene_id: sceneId, shots };
}

const SHOT_SIZE_SET = new Set<string>(SHOT_SIZES);

export function parseCompiledBoardMarkdown(source: string): { title: string; board: Board } | null {
  const text = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
  const titleMatch = /^#[ \t]+(.+?)(?:[ \t]*·[ \t]*分镜板)?[ \t]*$/m.exec(text);
  const title = titleMatch?.[1]?.trim() || "分镜板";
  const sections = splitMarkdownSections(text, "##");
  if (!sections.size) return null;
  const shots: BoardShot[] = [];
  for (const [shotId, block] of sections) {
    const idMatch = /^(S\d{2})-\d{2}$/.exec(shotId);
    if (!idMatch) continue;
    const promptSplit = block.split(/\n###[ \t]+完整提示词\s*\n+/);
    const bodyPart = promptSplit[0] ?? "";
    const final_prompt = (promptSplit[1] ?? "").trim();
    const specMatch = /^([^·\n]+?)\s*·\s*(.+?)\s*·\s*(\d+(?:\.\d+)?)\s*秒/m.exec(bodyPart);
    const shot_size = specMatch?.[1]?.trim() ?? "";
    if (!SHOT_SIZE_SET.has(shot_size) || !specMatch) return null;
    const purpose = /^镜头意图[：:]\s*(.+)$/m.exec(bodyPart)?.[1]?.trim();
    const actionMatch = /(?:^|\n)动作[：:]\s*([\s\S]*?)(?=\n对白[：:]|$)/.exec(bodyPart);
    const dialogueMatch = /(?:^|\n)对白[：:]\s*\n?([\s\S]*)$/.exec(bodyPart);
    const partMatch = /^\[镜头\][ \t]*([\s\S]*?)(?=\n\[(?:场景|角色|道具|风格|例外|规格)\]|$)/.exec(final_prompt);
    shots.push({
      shot_id: shotId,
      scene_id: idMatch[1]!,
      location_id: "",
      character_ids: [],
      prop_ids: [],
      shot_size: shot_size as BoardShot["shot_size"],
      purpose,
      camera: specMatch[2]!.trim(),
      action: actionMatch?.[1]?.trim() ?? "",
      dialogue: dialogueMatch?.[1]?.trim() || undefined,
      duration_s: Number(specMatch[3]),
      shot_part: partMatch?.[1]?.trim() ?? "",
      injected_ids: [],
      final_prompt,
    });
  }
  return shots.length ? { title, board: { assembly_template: BOARD_ASSEMBLY_TEMPLATE, shots } } : null;
}
