import { type TSchema } from "typebox";
import { Value } from "typebox/value";
import {
  assembleBoard, BoardSceneInputSchema, SceneSchema, schemas, STAGES, storyboardWarnings,
  validateArtifact, validateBibleCoverage, validateBrief, type Board, type BoardShotInput, type Scene, type Stage,
} from "../contracts/index.js";
import { StoredBriefSchema } from "../contracts/brief.js";
import { MarkdownError, ScriptDialogueError, parseBibleEntry, parseBoardScene, parseDocument, parseScript, parseStory } from "./markdown.js";
import { COMPILED_BOARD, Workspace } from "./workspace.js";
import type { WorkspaceCheck, WorkspaceIssue } from "../server/protocol.js";

export type CheckScope = Stage | "brief" | "all";
export type Finding = { file: string; field: string; shot?: string; line?: number; message: string; type: "格式错" | "漏文件" | "越界写" };
export type CheckResult = { ok: boolean; errors: Finding[]; warnings: string[] };

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function inspect(workspace: Workspace, scope: CheckScope = "all") {
  const errors: Finding[] = [];
  const warnings: string[] = [];
  const includes = (stage: Stage) => scope === "all" || scope !== "brief" && STAGES.indexOf(stage) <= STAGES.indexOf(scope);
  const attempt = <T>(file: string, field: string, run: () => T): T | undefined => {
    try {
      return run();
    } catch (error) {
      const message = errorMessage(error);
      const absent = (error as NodeJS.ErrnoException)?.code === "ENOENT";
      // 原校验将多镜引用问题合在一个错误内。按场/镜头拆开，保留各条原文。
      const combinedBoardError = "分镜引用检查未通过：";
      const issues = file === "board/" && message.startsWith(combinedBoardError)
        ? message.slice(combinedBoardError.length).split(/；(?=S\d{2}(?: 镜头 | 没有镜头))/) : [message];
      for (const issue of issues) {
        const shot = file.startsWith("board/")
          ? (error instanceof MarkdownError ? error.shot : undefined) ?? /\bS\d{2}-\d{2}\b/.exec(issue)?.[0] : undefined;
        const scene = /\bS\d{2}\b/.exec(issue)?.[0];
        const slot = /\b[CLP]\d{2}\b/.exec(issue)?.[0];
        const located = file === "board/" && scene ? `board/${scene}.md`
          : file === "script/" && scene ? `script/${scene}.md`
            : file === "bible/" && slot ? `bible/${slot}.md` : file;
        errors.push({
          file: located, shot, field: error instanceof MarkdownError ? error.field : field,
          ...(error instanceof ScriptDialogueError ? { line: error.line } : {}),
          message: absent ? "缺少文件或目录" : issue.replaceAll(workspace.root + "/", ""),
          type: absent ? "漏文件" : "格式错",
        });
      }
    }
  };
  const structure = (file: string, schema: TSchema, data: unknown, shotIds?: string[]) => {
    const issues = Value.Errors(schema, data);
    for (const issue of issues) {
      const field = issue.instancePath || "/";
      const index = /^\/shots\/(\d+)(?:\/|$)/.exec(field)?.[1];
      errors.push({ file, field, shot: index === undefined ? undefined : shotIds?.[Number(index)], message: issue.message, type: "格式错" });
    }
    return issues.length === 0;
  };
  const files = (dir: string, pattern: RegExp) => {
    const entries = attempt(dir + "/", "files", () => workspace.list(dir)) ?? [];
    return entries.flatMap(({ kind, name }) => {
      if (kind !== "file" || !name.endsWith(".md")) return [];
      const id = name.slice(0, -3);
      if (pattern.test(id)) return [{ id, file: `${dir}/${name}` }];
      errors.push({ file: `${dir}/${name}`, field: "filename", message: "文件名须使用本工序的编号", type: "格式错" });
      return [];
    });
  };

  const brief = attempt("brief.md", "brief", () => {
    const { frontmatter } = parseDocument(workspace.read("brief.md"));
    if (!structure("brief.md", StoredBriefSchema, frontmatter)) return;
    validateBrief(frontmatter);
    return frontmatter;
  });
  const story = includes("story") ? attempt("story.md", "story", () => {
    const data = parseStory(workspace.read("story.md"));
    if (!structure("story.md", schemas.story, data)) return;
    validateArtifact("story", data);
    return data;
  }) : undefined;

  const script = includes("script") ? attempt("script/", "scenes", () => {
    const start = errors.length;
    const scenes = files("script", /^S\d{2}$/).flatMap(({ id, file }) => {
      const scene = attempt(file, "scene", () => parseScript(workspace.read(file), id));
      return scene && structure(file, SceneSchema, scene) ? [scene as Scene] : [];
    });
    if (errors.length !== start) return;
    const data = { scenes };
    validateArtifact("script", data);
    return data;
  }) : undefined;

  const bible = includes("bible") ? attempt("bible/", "entries", () => {
    const start = errors.length;
    const data: Record<"characters" | "locations" | "props", unknown[]> = { characters: [], locations: [], props: [] };
    const groups = { C: "characters", L: "locations", P: "props" } as const;
    for (const { id, file } of files("bible", /^[CLP]\d{2}$/)) {
      const entry = attempt(file, "entry", () => parseBibleEntry(workspace.read(file), id));
      const group = groups[id[0] as keyof typeof groups];
      if (entry && structure(file, schemas.bible.properties[group].items, entry)) data[group].push(entry);
    }
    if (errors.length !== start) return;
    validateArtifact("bible", data);
    if (script) attempt("bible/", "appears_in / 角色称呼 / 地点", () => validateBibleCoverage(data, script));
    return data;
  }) : undefined;

  const board = includes("board") ? attempt("board/", "shots", () => {
    const start = errors.length;
    const shots = files("board", /^S\d{2}$/).flatMap(({ id, file }) => {
      const scene = attempt(file, "shots", () => parseBoardScene(workspace.read(file), id));
      return scene && structure(file, BoardSceneInputSchema, scene, scene.shots.map(shot => shot.shot_id)) ? scene.shots as BoardShotInput[] : [];
    });
    if (errors.length !== start || !script || !bible) return;
    return assembleBoard({ shots }, script, bible, brief);
  }) : undefined;
  if (board && story) warnings.push(...storyboardWarnings(board, story));

  const result: CheckResult = { ok: errors.length === 0, errors, warnings };
  return { result, board, bible, story, script };
}

export function renderCompiled(title: string, board: Board): string {
  return [
    `# ${title} · 分镜板`,
    ...board.shots.map(shot => [
      `## ${shot.shot_id}`,
      `${shot.shot_size} · ${shot.camera} · ${shot.duration_s} 秒`,
      `镜头意图：${shot.purpose}`,
      `动作：${shot.action}`,
      ...(shot.dialogue ? [`对白：\n${shot.dialogue}`] : []),
      `### 完整提示词\n\n${shot.final_prompt}`,
    ].join("\n\n")),
  ].join("\n\n") + "\n";
}

export function assembleWorkspace(workspace: Workspace): CheckResult {
  const { result, board, story } = inspect(workspace);
  if (result.ok && board && story) workspace.writeCompiled(renderCompiled(story.title, board));
  return result;
}

export function scopeFor(path: string): CheckScope | undefined {
  if (path === "brief.md") return "brief";
  if (path === "story.md") return "story";
  if (!path.endsWith(".md")) return;
  const dir = path.split("/")[0];
  if (dir === "script" || dir === "bible" || dir === "board") return dir;
}

export function publicCheck(result?: CheckResult, path?: string): WorkspaceCheck {
  if (!result) return { status: "unchecked", issues: [] };
  const issues: WorkspaceIssue[] = result.errors.filter(issue => !path || issue.file === path)
    .map(({ file, field, message, type, shot, line }) => ({
      path: file, field, message, severity: "error",
      ...(line === undefined ? {} : { line }),
      hint: line !== undefined ? "请按报错中的行号修改正文。"
        : type === "漏文件" ? `请补齐 ${file}。` : `请检查${shot ? `镜头 ${shot} 的` : ""}${field}并重新校验。`,
    }));
  if (!path || path === COMPILED_BOARD) for (const message of result.warnings) {
    issues.push({ path: COMPILED_BOARD, message, severity: "warning", hint: "检查镜头时长与故事目标时长。" });
  }
  return { status: issues.some(issue => issue.severity === "error") ? "error" : issues.length ? "warning" : "ok", issues };
}

export function verifyDelivery(workspace: Workspace) {
  const inspected = inspect(workspace);
  const { result: check, board, story } = inspected;
  const result = { ...check, errors: [...check.errors] };
  if (result.ok && board && story) {
    let actual: string | undefined;
    try { actual = workspace.read(COMPILED_BOARD); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    if (actual !== renderCompiled(story.title, board)) {
      result.ok = false;
      result.errors.push({
        file: COMPILED_BOARD, field: "content",
        type: actual === undefined ? "漏文件" : "格式错",
        message: actual === undefined ? "未调用 assemble_board 生成分镜板" : "拼装产物与当前输入不匹配",
      });
    }
  }
  return { ...inspected, check, result };
}
