import { BOARD_ASSEMBLY_TEMPLATE, SHOT_SIZES, type Board, type BoardShot } from "@contracts";
import { splitMarkdownSections } from "./frontmatter.js";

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
