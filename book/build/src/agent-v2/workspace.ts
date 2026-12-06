import {
  appendFileSync, closeSync, constants, fstatSync, lstatSync, mkdirSync, mkdtempSync, openSync, readFileSync,
  readdirSync, realpathSync, renameSync, rmSync, unlinkSync, writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

export const COMPILED_BOARD = "board/compiled/storyboard.md";
const readOnly = [".reelloom", "board/compiled", "skills"];
const searchLimit = 60;
const readLimit = 4000;

export class WorkspacePathError extends Error {}

function deny(reason: string): never {
  throw new WorkspacePathError(`path_denied: ${reason}`);
}

function parts(path: string): string[] {
  if (path.startsWith("/") || /[\\\0]|^[A-Za-z]:/.test(path)) deny("请使用工作区相对路径");
  const segments = path.split("/");
  if (segments.includes("..")) deny("路径不允许 ..");
  return segments.filter(segment => segment && segment !== ".");
}

const hidden = (name: string) => name.startsWith(".") || /^(id_(rsa|ecdsa|ed25519)(\.pub)?|credentials(\.[^/]+)?|auth\.json)$/i.test(name)
  || /\.(pem|key|p12|pfx)$/i.test(name);

export class Workspace {
  readonly root: string;

  constructor(root: string) {
    if (!lstatSync(root).isDirectory()) deny("工作区根必须是真实目录");
    this.root = realpathSync(root);
  }

  normalize(path: string): string { return parts(path).join("/"); }

  private access(path: string, mode: "read" | "write" | "compile" | "system", parents = false) {
    if (!lstatSync(this.root).isDirectory() || realpathSync(this.root) !== this.root) deny("工作区目录已变化");
    const segments = parts(path);
    const normalized = segments.join("/");
    if (mode !== "system" && segments.some(hidden)) deny("拒绝访问隐私文件或系统目录");
    if (mode !== "read" && !segments.length) deny("写入需要文件路径");
    if (mode === "write" && readOnly.some(dir => normalized === dir || normalized.startsWith(dir + "/"))) {
      deny(`${normalized} 位于只读目录`);
    }
    let target = this.root;
    for (const [index, segment] of segments.entries()) {
      target = join(target, segment);
      const last = index === segments.length - 1;
      let stat = lstatSync(target, { throwIfNoEntry: false });
      if (!stat && parents && !last) {
        mkdirSync(target, { mode: 0o700 });
        stat = lstatSync(target);
      }
      if (!stat) continue;
      if (stat.isSymbolicLink()) deny("禁止访问符号链接");
      if (!last && !stat.isDirectory()) deny("父路径不是目录");
      if (!stat.isDirectory() && (!stat.isFile() || stat.nlink !== 1)) deny("禁止访问特殊文件或硬链接");
    }
    return target;
  }

  read(path: string): string {
    return this.readText(this.access(path, "read"));
  }

  private readText(file: string): string {
    const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const stat = fstatSync(fd);
      if (!stat.isFile() || stat.nlink !== 1) deny("读取仅允许普通文件");
      try { return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(readFileSync(fd)); }
      catch (error) { if (error instanceof TypeError) deny("仅支持 UTF-8 文本"); throw error; }
    } finally {
      closeSync(fd);
    }
  }

  readRange(path: string, startLine = 1, endLine?: number): string {
    if (!Number.isInteger(startLine) || startLine < 1 ||
        (endLine !== undefined && (!Number.isInteger(endLine) || endLine < startLine))) {
      throw new Error("行号从 1 开始，结束行号不得小于开始行");
    }
    const source = this.read(path);
    if (startLine === 1 && endLine === undefined && source.length <= readLimit) return source;
    const lines = source.match(/[^\n]*\n|[^\n]+$/g) ?? [];
    if (startLine > lines.length) throw new Error(`开始行号 ${startLine} 超出文件范围（共 ${lines.length} 行）`);
    const selected = lines.slice(startLine - 1, endLine).join("");
    const truncated = selected.length > readLimit;
    const shown = selected.slice(0, readLimit);
    const last = startLine - 1 + (shown.match(/[^\n]*\n|[^\n]+$/g)?.length ?? 0);
    const hint = truncated ? "\n[结果已截断，末行可能不完整。请先用 search_files 定位，再通过 start_line 和 end_line 分段读取。]" : "";
    return `[第 ${startLine}–${last} 行，共 ${lines.length} 行]\n${shown}${hint}`;
  }

  list(path = "."): Array<{ name: string; kind: "directory" | "file" }> {
    return readdirSync(this.access(path, "read"), { withFileTypes: true })
      .filter(entry => !hidden(entry.name) && (entry.isDirectory() ||
        (entry.isFile() && lstatSync(join(entry.parentPath, entry.name)).nlink === 1)))
      .map(entry => ({ name: entry.name, kind: entry.isDirectory() ? "directory" as const : "file" as const }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  write(path: string, text: string): void {
    this.save(this.access(path, "write", true), text);
  }

  writeCompiled(text: string): void {
    this.save(this.access(COMPILED_BOARD, "compile", true), text);
  }

  assertWritable(path: string) { this.access(path, "write"); }

  isReadOnly(path: string) { return readOnly.some(dir => path === dir || path.startsWith(dir + "/")); }

  delete(path: string) { unlinkSync(this.access(path, "write")); }

  move(from: string, to: string) {
    renameSync(this.access(from, "write"), this.access(to, "write", true));
  }

  systemPath(path: string, parents = false) {
    return this.access(`.reelloom/${path}`, "system", parents);
  }

  readSystem(path: string) { return this.readText(this.systemPath(path)); }

  writeSystem(path: string, text: string) { this.save(this.systemPath(path, true), text); }

  appendSystem(path: string, text: string) {
    const fd = openSync(this.systemPath(path, true),
      constants.O_APPEND | constants.O_CREAT | constants.O_WRONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK, 0o600);
    try {
      const stat = fstatSync(fd);
      if (!stat.isFile() || stat.nlink !== 1) deny("系统日志必须是普通文件");
      appendFileSync(fd, text);
    } finally { closeSync(fd); }
  }

  private save(target: string, text: string) {
    const staging = mkdtempSync(join(dirname(target), ".write-"));
    try {
      const file = join(staging, "content");
      writeFileSync(file, text, { mode: 0o600, flag: "wx" });
      renameSync(file, target);
    } finally {
      rmSync(staging, { recursive: true, force: true });
    }
  }

  edit(path: string, oldText: string, newText: string, all: boolean): number {
    this.access(path, "write");
    if (!oldText) throw new Error("old_text 不能为空");
    const original = this.read(path);
    const segments = original.split(oldText);
    const changes = segments.length - 1;
    if (changes === 0) throw new Error("找不到 old_text，请读取文件后使用原文");
    if (changes > 1 && !all) {
      let offset = 0;
      let line = 1;
      const lineBreaks = oldText.split("\n").length - 1;
      const matches = segments.slice(0, -1).map(before => {
        offset += before.length;
        line += before.split("\n").length - 1;
        const left = offset === 0 ? 0 : original.lastIndexOf("\n", offset - 1) + 1;
        const afterMatch = offset + oldText.length;
        const lineEnd = original.indexOf("\n", afterMatch);
        const snippet = original.slice(Math.max(left, offset - 42), Math.min(
          lineEnd < 0 ? original.length : lineEnd, afterMatch + 42, offset + 100,
        ));
        const location = lineBreaks ? `第 ${line}–${line + lineBreaks} 行` : `第 ${line} 行`;
        offset = afterMatch;
        line += lineBreaks;
        return `${location} ${JSON.stringify(snippet)}`;
      });
      throw new Error(`old_text 在 ${path} 匹配 ${changes} 处。请提供能唯一定位的更长片段，或设 replace_all: true。\n${matches.join("\n")}`);
    }
    this.write(path, segments.join(newText));
    return changes;
  }

  search(path: string, query: string) {
    if (!query) throw new Error("搜索词不能为空");
    const matches: Array<{ path: string; line: number; text: string }> = [];
    const scan = (file: string) => {
      for (const [index, line] of this.read(file).split(/\r?\n/).entries()) {
        if (line.includes(query)) matches.push({ path: file, line: index + 1, text: line.trim() });
        if (matches.length >= searchLimit) break;
      }
    };
    const visit = (dir: string) => {
      for (const entry of this.list(dir)) {
        const name = parts(dir).concat(entry.name).join("/");
        if (entry.kind === "directory") visit(name);
        else if (entry.name.endsWith(".md")) scan(name);
        if (matches.length >= searchLimit) return;
      }
    };
    if (lstatSync(this.access(path, "read")).isFile()) scan(this.normalize(path));
    else visit(path);
    return matches;
  }
}
