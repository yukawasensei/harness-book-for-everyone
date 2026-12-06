import { boardInput } from "../contracts/board.js";
import type { StoredBrief } from "../contracts/brief.js";
import type { Artifacts } from "../contracts/index.js";

export function markdown(fields: object, body = "") {
  const yaml = Object.entries(fields).filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join("\n");
  return `---\n${yaml}\n---\n\n${body}\n`;
}

export function briefMarkdown(brief: StoredBrief, body = "") { return markdown(brief, body); }

export function artifactFiles(artifacts: Partial<Artifacts>): Record<string, string> {
  const files: Record<string, string> = {};
  if (artifacts.story) {
    const { beats, ...headers } = artifacts.story;
    files["story.md"] = markdown(headers, ["起", "承", "转", "合"].map((part, i) => `## ${part}\n\n${beats[i]}`).join("\n\n"));
  }
  for (const { lines, ...headers } of artifacts.script?.scenes ?? []) {
    files[`script/${headers.scene_id}.md`] = markdown(headers, lines.map(line => line.kind === "action"
      ? line.text : `**${line.character}**：${line.text.replaceAll("\n", "\n  ")}`).join("\n\n"));
  }
  for (const { appearance, ...headers } of artifacts.bible?.characters ?? [])
    files[`bible/${headers.id}.md`] = markdown(headers, appearance);
  for (const { description, ...headers } of [...artifacts.bible?.locations ?? [], ...artifacts.bible?.props ?? []])
    files[`bible/${headers.id}.md`] = markdown(headers, description);

  if (artifacts.board) {
    const scenes = new Map<string, ReturnType<typeof boardInput>["shots"]>();
    for (const shot of boardInput(artifacts.board).shots) {
      const group = scenes.get(shot.scene_id);
      if (group) group.push(shot);
      else scenes.set(shot.scene_id, [shot]);
    }
    for (const [scene_id, shots] of scenes) {
      files[`board/${scene_id}.md`] = markdown({ scene_id }, shots.map(shot => {
        const fields = {
          地点: shot.location_id, 角色: shot.character_ids.join("、") || "[]", 道具: shot.prop_ids.join("、") || "[]",
          景别: shot.shot_size, 镜头意图: shot.purpose, 机位: shot.camera, 时长: shot.duration_s,
          动作: shot.action, 对白: shot.dialogue, 镜头描述: shot.shot_part,
        };
        return [`## ${shot.shot_id}`, ...Object.entries(fields).filter(([, value]) => value !== undefined)
          .map(([key, value]) => `- ${key}：${String(value).replaceAll("\n", "\n  ")}`)].join("\n");
      }).join("\n\n"));
    }
  }
  return files;
}
