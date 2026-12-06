import { parseFrontmatter } from "@earendil-works/pi-coding-agent";
import { parseBoardSceneDocument } from "../contracts/board-markdown.js";
import { MarkdownError, checkFileId, sections } from "../contracts/markdown-structure.js";

export { MarkdownError };

function mapping(value: unknown, field: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new MarkdownError(field, "须为 YAML 映射");
  }
  return value as Record<string, unknown>;
}

export function parseDocument(source: string) {
  const text = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const closing = /^---[ \t]*$/m.exec(text.slice(4));
  if (!text.startsWith("---\n") || !closing) {
    throw new MarkdownError("front-matter", "首行和 YAML 结束行须分别为独立的 ---");
  }
  const offset = closing.index + 4;
  let frontmatter: Record<string, unknown>;
  try {
    // 给 Pi 的解析器传独立边界，避免把 YAML 内以 --- 开头的文本当作结束行。
    const yaml = text.slice(4, offset);
    if (/^---/m.test(yaml)) throw new Error("YAML 内容含非法分隔行");
    frontmatter = mapping(parseFrontmatter(`---\n${yaml}\n---\n`).frontmatter, "front-matter");
  } catch (error) {
    throw new MarkdownError("front-matter", `YAML 解析失败：${(error as Error).message}`);
  }
  return { frontmatter, body: text.slice(offset + closing[0].length).trim() };
}

function bodyFields(frontmatter: Record<string, unknown>, values: Record<string, unknown>) {
  for (const field of Object.keys(values)) {
    if (Object.hasOwn(frontmatter, field)) throw new MarkdownError(field, "请只在正文中填写该字段");
  }
  return { ...frontmatter, ...values };
}

export function parseStory(source: string) {
  const { frontmatter, body } = parseDocument(source);
  const beats = sections(body, "##", "beats");
  const names = ["起", "承", "转", "合"];
  for (const name of names) {
    if (!beats.get(name)) throw new MarkdownError("beats", `正文缺少非空小节 ## ${name}`);
  }
  if ([...beats.keys()].join() !== names.join()) throw new MarkdownError("beats", "正文须依次且仅包含起、承、转、合");
  return bodyFields(frontmatter, { beats: names.map(name => beats.get(name)) });
}

export function parseScript(source: string, sceneId: string) {
  const { frontmatter, body } = parseDocument(source);
  checkFileId(frontmatter.scene_id, sceneId, "scene_id");
  const result: Array<{ kind: "action" | "dialogue"; text: string; character?: string }> = [];
  let action: string[] = [];
  const finishAction = () => {
    if (action.length) result.push({ kind: "action", text: action.join("\n") });
    action = [];
  };
  for (const raw of body.split("\n")) {
    const line = raw.trim();
    const speech = /^\*\*(.*?)\*\*[：:]\s*(.*)$/.exec(line);
    if (speech) {
      finishAction();
      result.push({ kind: "dialogue", character: speech[1].trim(), text: speech[2] });
    } else if (/^[ \t]+\S/.test(raw) && result.at(-1)?.kind === "dialogue" && !action.length) {
      result[result.length - 1].text += "\n" + line;
    } else if (line.startsWith("**")) {
      throw new MarkdownError("lines", "对白须写成 **角色**：台词");
    } else if (line) {
      action.push(line);
    } else {
      finishAction();
    }
  }
  finishAction();
  return { ...bodyFields(frontmatter, { lines: result }), lines: result };
}

export function parseBibleEntry(source: string, id: string) {
  const { frontmatter, body } = parseDocument(source);
  checkFileId(frontmatter.id, id, "id");
  return bodyFields(frontmatter, { [id.startsWith("C") ? "appearance" : "description"]: body });
}

export function parseBoardScene(source: string, sceneId: string) {
  return parseBoardSceneDocument(parseDocument(source), sceneId);
}
