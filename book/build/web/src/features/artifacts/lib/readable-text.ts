import type { Artifacts, Stage } from "../../../../../src/contracts/index.js";

export type TextGroup = { id: string; label: string; category?: string; lines: string[] };

/** 文本化属于产物领域，留在 feature lib；通用 diff 仍在 web/src/lib。 */
export function storyTextGroups(story: Artifacts["story"]): TextGroup[] {
  return [{ id: "story", label: "故事", lines: [
    `片名：${story.title}`, `一句话冲突：${story.logline}`, `类型：${story.genre}`,
    `受众：${story.audience}`, `目标时长：${story.target_minutes} 分钟`,
    ...story.beats.map((beat, index) => {
      const label = ["起", "承", "转", "合"][index];
      return new RegExp(`^${label}[：:]`).test(beat) ? beat : `${label}：${beat}`;
    }),
    `基调：${story.tone}`,
  ] }];
}

export function scriptTextGroups(script: Artifacts["script"]): TextGroup[] {
  return script.scenes.map(scene => ({ id: scene.scene_id, label: scene.scene_id, lines: [
    `${scene.scene_id} · ${scene.heading}`, `概要：${scene.summary}`,
    ...scene.lines.map(line => line.kind === "action" ? `（动作）${line.text}` : `${line.character}：${line.text}`),
  ] }));
}

export function bibleTextGroups(bible: Artifacts["bible"]): TextGroup[] {
  return ([["characters", "角色"], ["props", "道具"], ["locations", "场景"]] as const)
    .flatMap(([key, category]) => bible[key].map(entry => ({
      id: entry.id, label: `${entry.id} ${entry.name}`, category, lines: [
        `${entry.id} ${entry.name}`,
        `固定外观：${"appearance" in entry ? entry.appearance : entry.description}`,
        `出场场次：${entry.appears_in.join("、")}`,
        ...("role" in entry ? [
          `别名：${entry.aliases?.join("、") || "无"}`, `定位：${entry.role}`, `性格：${entry.personality}`,
        ] : []),
      ],
    })));
}

/** 消费现有 Markdown 导出（由 renderBoardMarkdown 生成），不重新拼装镜头或读取当前上游。
 * 跳过文档元数据，围栏内原文逐行保留；只解析围栏外的镜号与字段标题。 */
export function boardTextGroups(markdown: string): TextGroup[] {
  const groups: TextGroup[] = [];
  let group: TextGroup | undefined;
  let fence = "";
  for (const line of markdown.trimEnd().split(/\r?\n/)) {
    const delimiter = line.match(/^(`{3,})(?:text)?$/)?.[1];
    if (fence) {
      if (line === fence) fence = "";
      else group?.lines.push(line);
    } else if (delimiter) {
      fence = delimiter;
    } else {
      const shot = line.match(/^## (S\d{2}-\d{2})$/)?.[1];
      if (shot) {
        const id = shot.split("-")[0];
        group = groups.find(item => item.id === id);
        if (!group) { group = { id, label: id, lines: [] }; groups.push(group); }
        group.lines.push(shot);
      } else if (line && group) {
        group.lines.push(line.replace(/^### (.+)$/, "$1："));
      }
    }
  }
  if (!groups.length) throw new Error("分镜板导出正文中没有镜头，无法对比。");
  return groups;
}

/** board 的输入为既有导出接口返回的 Markdown，其余工序为已读取的产物 JSON。 */
export function readableTextGroups(stage: Stage, value: unknown): TextGroup[] {
  switch (stage) {
    case "story": return storyTextGroups(value as Artifacts["story"]);
    case "script": return scriptTextGroups(value as Artifacts["script"]);
    case "bible": return bibleTextGroups(value as Artifacts["bible"]);
    case "board": return boardTextGroups(value as string);
  }
}
