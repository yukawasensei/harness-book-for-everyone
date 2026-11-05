import { SHOT_SIZES, type StoredShot, type Artifacts } from "./index.js";
import { cameraWarnings } from "./shot-rules.js";

/** 字符串台词必须逐行标注说话人；不猜测无标注文字的归属。 */
export function dialogueSpeakers(dialogue: string): string[] {
  return dialogue.split(/\r?\n/).map(line => line.match(/^\s*([^：:\n]+)[：:]\s*\S/)?.[1].trim() ?? "");
}

export function validateStoryboardReferences(board: { shots: StoredShot[] }, script: Artifacts["script"], bible: Artifacts["bible"], complete = true): void {
  const issues: string[] = [];
  const counts = new Map<string, number>();
  for (const shot of board.shots) {
    const at = `${shot.scene_id} 镜头 ${shot.shot_id}`;
    if (!script.scenes.some(scene => scene.scene_id === shot.scene_id)) issues.push(`${at} 场次不存在于采用剧本；请使用已有场号`);
    const count = (counts.get(shot.scene_id) ?? 0) + 1;
    counts.set(shot.scene_id, count);
    const expected = `${shot.scene_id}-${String(count).padStart(2, "0")}`;
    if (shot.shot_id !== expected) issues.push(`${at} 编号应为 ${expected}；前缀须与场号一致，同场从 01 连续且不重复`);
    const references = [
      ["地点", shot.location_id, bible.locations],
      ...shot.character_ids.map(id => ["角色", id, bible.characters] as const),
      ...shot.prop_ids.map(id => ["道具", id, bible.props] as const),
    ] as const;
    for (const [label, id, entries] of references) {
      const entry = entries.find(entry => entry.id === id);
      if (!entry) issues.push(`${at} 引用不存在的${label}“未登记${label}（${id}）”；请改用已采用设定集中的编号，缺设定须回到设定集补齐`);
      else if (label !== "道具" && !entry.appears_in.includes(shot.scene_id)) issues.push(`${at} ${label} ${entry.name}（${id}）的出场场次不包含 ${shot.scene_id}；请改镜头或回到设定集修正出场场次`);
    }
    for (const [field, text] of [["动作 action", shot.action], ["机位 camera", shot.camera]] as const) {
      for (const character of bible.characters) {
        if (shot.character_ids.includes(character.id)) continue;
        const mentioned = [character.name, ...(character.aliases ?? [])].find(name => text.includes(name.trim()));
        if (mentioned) issues.push(`${at} ${field} 提到“${mentioned}”，该角色 ${character.name}（${character.id}）不在本镜角色引用中；请移除镜头外角色，或修正 character_ids 并核对出场场次`);
      }
    }
    const conflictingSizes = SHOT_SIZES.filter(size => size !== shot.shot_size && shot.camera.includes(size));
    if (conflictingSizes.length) issues.push(`${at} 机位 camera 中的景别“${conflictingSizes.join("、")}”与 shot_size“${shot.shot_size}”冲突；请将景别只写在 shot_size，camera 仅保留机位与运镜`);
    if (shot.dialogue !== undefined && !shot.character_ids.length) issues.push(`${at} 存在 dialogue 时 character_ids 不得为空；请将说话人加入角色引用，或移除对白`);
    else if (shot.dialogue !== undefined) for (const speaker of dialogueSpeakers(shot.dialogue)) {
      const character = bible.characters.find(c => [c.id, c.name, ...(c.aliases ?? [])].some(name => name.trim() === speaker));
      if (!speaker || !character || !shot.character_ids.includes(character.id)) issues.push(`${at} 台词说话人${character ? `${character.name}（${character.id}）` : `“${speaker || "未标注"}”`}不在镜头角色中；请每行使用“角色名：台词”，并将已有说话人加入角色引用`);
    }
  }
  if (complete) for (const scene of script.scenes) if (!counts.has(scene.scene_id)) issues.push(`${scene.scene_id} 没有镜头；请补交该场至少一镜`);
  if (issues.length) throw new Error(`分镜引用检查未通过：${issues.join("；")}`);
}

/** 与目标相差超过 20% 提醒人审，不阻止创作版本保存。 */
export const STORYBOARD_DURATION_TOLERANCE = 0.2;
export function storyboardWarnings(board: { shots: StoredShot[] }, story: Artifacts["story"]): string[] {
  const total = board.shots.reduce((sum, shot) => sum + shot.duration_s, 0);
  const target = story.target_minutes * 60;
  const durationWarnings = Math.abs(total - target) > target * STORYBOARD_DURATION_TOLERANCE
    ? [`警告：分镜合计 ${total} 秒，故事目标 ${target} 秒，偏差超过 20%；请人工检查节奏与目标时长。`] : [];
  return [...durationWarnings, ...cameraWarnings(board.shots)];
}

