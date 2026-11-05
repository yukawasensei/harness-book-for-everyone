import { FIXED_DESCRIPTION_LIMITS, PLOT_WORDS, type Artifacts } from "./index.js";

/** 固定描述只做可复现的粗筛；语义与视觉质量仍需人审。 */
export function validateBibleStructure(bible: Artifacts["bible"]): void {
  const seen = new Set<string>();
  const names = new Map<string, string>();
  for (const entry of [...bible.characters, ...bible.props, ...bible.locations]) {
    if (seen.has(entry.id)) throw new Error(`设定集编号重复：${entry.id}`);
    seen.add(entry.id);
    const description = "appearance" in entry ? entry.appearance : entry.description;
    const length = Array.from(description.trim()).length;
    const { min, max } = FIXED_DESCRIPTION_LIMITS;
    if (length < min || length > max) throw new Error(`${entry.id} 固定描述须为 ${min}–${max} 个字符（去除首尾空白计数）`);
    if (/S\d+|第\s*[\d零〇一二三四五六七八九十百]+\s*场/i.test(description)) throw new Error(`${entry.id} 固定描述不得含场次号，请仅描述稳定外观`);
    const words = PLOT_WORDS.filter(word => description.includes(word));
    if (words.length) throw new Error(`${entry.id} 固定描述含剧情词：${words.join("、")}；请移入剧本或镜头动作（粗筛仍需人工审阅）`);
  }
  for (const character of bible.characters) {
    for (const name of [character.name, ...(character.aliases ?? [])]) {
      const key = name.trim();
      if (names.has(key)) throw new Error(`角色称呼“${key}”重复：${names.get(key)} 与 ${character.id}；请消除名称或别名歧义`);
      names.set(key, character.id);
    }
  }
}

/** 跨产物检查只接受存储层读取的人工采用剧本。 */
export function validateBibleCoverage(bible: Artifacts["bible"], script: Artifacts["script"]): void {
  const issues: string[] = [];
  const sceneIds = new Set(script.scenes.map(scene => scene.scene_id));
  for (const entry of [...bible.characters, ...bible.props, ...bible.locations]) {
    for (const scene of entry.appears_in) if (!sceneIds.has(scene)) issues.push(`${entry.name}（${entry.id}） 出场场次 ${scene} 不存在于采用剧本`);
  }
  for (const scene of script.scenes) {
    const speakers = new Set(scene.lines.filter(line => line.kind === "dialogue").map(line => line.character.trim()));
    for (const speaker of speakers) {
      const character = bible.characters.find(c => [c.name, ...(c.aliases ?? [])].some(name => name.trim() === speaker));
      if (!character) issues.push(`缺少台词角色“${speaker}”（${scene.scene_id}），请补充角色或别名`);
      else if (!character.appears_in.includes(scene.scene_id)) issues.push(`角色 ${character.name}（${character.id}）出场场次缺少 ${scene.scene_id}`);
    }
    if (!bible.locations.some(location => location.appears_in.includes(scene.scene_id))) issues.push(`${scene.scene_id} 缺少关联地点，请补充地点的出场场次`);
  }
  if (issues.length) throw new Error(`设定集覆盖检查未通过：${issues.join("；")}`);
}

