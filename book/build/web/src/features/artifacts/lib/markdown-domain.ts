import type { Artifacts, Bible, Scene } from "../../../../../src/contracts/index.js";
import { BoardSceneInputSchema, type BoardShot } from "@contracts";
import { parseBoardSceneDocument } from "@contracts/board-markdown";
import { Value } from "typebox/value";
import { splitFrontmatter, splitMarkdownSections } from "./frontmatter.js";

export { parseCompiledBoardMarkdown } from "./compiled-board.js";

export type DomainKind =
  | "story"
  | "script"
  | "bible"
  | "board-scene"
  | "board-compiled"
  | "markdown";

export type ParsedBibleEntry =
  | { kind: "character"; entry: Bible["characters"][number] }
  | { kind: "prop"; entry: Bible["props"][number] }
  | { kind: "location"; entry: Bible["locations"][number] };

export function detectDomainKind(path: string): DomainKind {
  if (path === "story.md") return "story";
  if (/^script\/S\d{2}\.md$/.test(path)) return "script";
  if (/^bible\/[CLP]\d{2}\.md$/.test(path)) return "bible";
  if (/^board\/S\d{2}\.md$/.test(path)) return "board-scene";
  if (path === "board/compiled/storyboard.md" || /^board\/compiled\/.*\.md$/.test(path)) {
    return "board-compiled";
  }
  return "markdown";
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map(item => String(item).trim()).filter(Boolean);
}

export function parseStoryMarkdown(source: string): Artifacts["story"] | null {
  const { frontmatter, body } = splitFrontmatter(source);
  if (!frontmatter) return null;
  const title = asString(frontmatter.title);
  const logline = asString(frontmatter.logline);
  const genre = asString(frontmatter.genre);
  const audience = asString(frontmatter.audience);
  const tone = asString(frontmatter.tone);
  const target_minutes = typeof frontmatter.target_minutes === "number" ? frontmatter.target_minutes : null;
  if (!title || !logline || !genre || !audience || !tone || !target_minutes || target_minutes <= 0) {
    return null;
  }
  const sections = splitMarkdownSections(body, "##");
  const beatNames = ["起", "承", "转", "合"] as const;
  const beats = beatNames.map(name => sections.get(name)?.trim() ?? "");
  if (beats.some(b => !b) || sections.size !== 4) return null;
  return { title, logline, genre, audience, target_minutes, tone, beats };
}

export function parseScriptSceneMarkdown(source: string, expectedSceneId: string): Scene | null {
  const { frontmatter, body } = splitFrontmatter(source);
  if (!frontmatter) return null;
  const scene_id = asString(frontmatter.scene_id) ?? expectedSceneId;
  const heading = asString(frontmatter.heading);
  const summary = asString(frontmatter.summary);
  if (!heading || !summary) return null;
  const lines: Scene["lines"] = [];
  let action: string[] = [];
  const flush = () => {
    if (action.length) lines.push({ kind: "action", text: action.join("\n") });
    action = [];
  };
  for (const raw of body.split("\n")) {
    const line = raw.trim();
    const speech = /^\*\*(.*?)\*\*[：:]\s*(.*)$/.exec(line);
    if (speech) {
      flush();
      lines.push({ kind: "dialogue", character: speech[1]!.trim(), text: speech[2] ?? "" });
    } else if (line) {
      action.push(line);
    } else {
      flush();
    }
  }
  flush();
  if (!lines.length) return null;
  return { scene_id, heading, summary, lines };
}

export function parseBibleEntryMarkdown(source: string, expectedId: string): ParsedBibleEntry | null {
  const { frontmatter, body } = splitFrontmatter(source);
  if (!frontmatter) return null;
  const id = asString(frontmatter.id) ?? expectedId;
  const name = asString(frontmatter.name);
  const appears_in = asStringList(frontmatter.appears_in);
  const desc = body.trim();
  if (!name || !desc) return null;
  if (id.startsWith("C")) {
    const role = asString(frontmatter.role) ?? "角色";
    const personality = asString(frontmatter.personality) ?? "未填写";
    const aliases = asStringList(frontmatter.aliases);
    return {
      kind: "character",
      entry: { id, name, ...(aliases.length ? { aliases } : {}), role, appearance: desc, personality, appears_in },
    };
  }
  if (id.startsWith("P")) {
    return { kind: "prop", entry: { id, name, description: desc, appears_in } };
  }
  return { kind: "location", entry: { id, name, description: desc, appears_in } };
}

export function parseBoardSceneMarkdown(
  source: string,
  sceneId: string,
): { sceneId: string; shots: BoardShot[] } | null {
  const { frontmatter, body } = splitFrontmatter(source);
  if (!frontmatter) return null;

  try {
    const parsed = parseBoardSceneDocument({ frontmatter, body }, sceneId);
    if (!Value.Check(BoardSceneInputSchema, parsed)) return null;
    return {
      sceneId: parsed.scene_id,
      shots: parsed.shots.map(shot => ({
        ...shot,
        injected_ids: [],
        final_prompt: `[镜头] ${shot.shot_part}`,
      })),
    };
  } catch {
    return null;
  }
}
