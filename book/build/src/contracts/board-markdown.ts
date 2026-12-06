import { MarkdownError, checkFileId, sections } from "./markdown-structure.js";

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
