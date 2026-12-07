import { parseFrontmatter } from "@earendil-works/pi-coding-agent";
import { parseBoardSceneDocument } from "../contracts/board-markdown.js";
import { MarkdownError, checkFileId, sections } from "../contracts/markdown-structure.js";

export { MarkdownError };

export class ScriptDialogueError extends MarkdownError {
  constructor(message: string, readonly line: number) { super("lines", message); }
}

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
  const untrimmedBody = text.slice(offset + closing[0].length);
  const body = untrimmedBody.trimStart();
  const bodyStartLine = text.slice(0, text.length - body.length).split("\n").length;
  return { frontmatter, body: body.trimEnd(), bodyStartLine };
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
  const { frontmatter, body, bodyStartLine } = parseDocument(source);
  checkFileId(frontmatter.scene_id, sceneId, "scene_id");
  const result: Array<{ kind: "action" | "dialogue"; text: string; character?: string }> = [];
  const dialogueErrors: string[] = [];
  const maxDialogueErrors = 5;
  let errorCount = 0;
  let firstErrorLine = 0;
  let action: string[] = [];
  const finishAction = () => {
    if (action.length) result.push({ kind: "action", text: action.join("\n") });
    action = [];
  };
  for (const [index, raw] of body.split("\n").entries()) {
    const line = raw.trim();
    const performanceNote = /^(\*\*(?:(?!\*\*).)+\*\*)\s*(（.*?）|\(.*?\))\s*[：:]\s*(.*)$/.exec(line);
    const speech = performanceNote ? null : /^\*\*(.*?)\*\*[：:]\s*(.*)$/.exec(line);
    if (speech) {
      finishAction();
      result.push({ kind: "dialogue", character: speech[1].trim(), text: speech[2] });
    } else if (!performanceNote && /^[ \t]+\S/.test(raw) && result.at(-1)?.kind === "dialogue" && !action.length) {
      result[result.length - 1].text += "\n" + line;
    } else if (line.startsWith("**")) {
      errorCount++;
      if (dialogueErrors.length === maxDialogueErrors) continue;
      const lineNumber = bodyStartLine + index;
      if (!firstErrorLine) firstErrorLine = lineNumber;
      const characters = [...line];
      const excerpt = characters.length > 40 ? characters.slice(0, 40).join("") + "…" : line;
      let reason = "对白须写成 **角色**：台词。";
      if (performanceNote) {
        const [, role, note, dialogue] = performanceNote;
        reason = `角色名后不能接括号说明。改为「${role}：${note}${dialogue}」。`;
      } else if (/^\*\*[^*：:]+\*\*$/.test(line)) {
        reason = "正文不能整行加粗。台词写成 **角色**：台词，场景信息写进 frontmatter 的 heading，强调句直接去掉加粗。";
      }
      dialogueErrors.push(`第 ${lineNumber} 行「${excerpt}」 ${reason}`);
    } else if (line) {
      action.push(line);
    } else {
      finishAction();
    }
  }
  if (errorCount) {
    const omitted = errorCount - dialogueErrors.length;
    if (omitted) dialogueErrors.push(`另有 ${omitted} 处对白格式错误。`);
    throw new ScriptDialogueError(dialogueErrors.join(" "), firstErrorLine);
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
