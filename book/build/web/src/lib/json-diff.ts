import { diffLines } from "diff";

export type DiffLineKind = "equal" | "add" | "remove";

export type DiffLine = {
  kind: DiffLineKind;
  text: string;
  /** 左侧（旧）行号；新增行无左侧号。 */
  left?: number;
  /** 右侧（新）行号；删除行无右侧号。 */
  right?: number;
};

/** 稳定格式化 JSON，供源文件视图与对比共用。 */
export function formatJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * 解析对比基线版本：优先同工序来源（改稿 revise_from / 重拼 reassembled_from），
 * 否则取版本列表中小于当前的最近一版（上一版本）。
 * 注：provenance.based_on 是上游工序版本映射，不能直接作同文件 diff 基线。
 */
export function resolveDiffBaseVersion(
  version: number,
  versions: readonly number[],
  source?: { revise_from?: number; reassembled_from?: number } | null,
): number | null {
  const candidates = [source?.revise_from, source?.reassembled_from]
    .filter((v): v is number => typeof v === "number" && versions.includes(v) && v !== version);
  if (candidates.length > 0) return candidates[0]!;
  const prior = versions.filter(v => v < version).sort((a, b) => b - a)[0];
  return prior ?? null;
}

/** 对两份值做格式化 JSON 的按行统一 diff。 */
export function diffFormattedJson(before: unknown, after: unknown): DiffLine[] {
  return diffTextLines(formatJson(before), formatJson(after));
}

/** 正文与 JSON 共用的逐行 diff；空文本表示零行。 */
export function diffTextLines(before: string, after: string): DiffLine[] {
  const changes = diffLines(before, after);
  const lines: DiffLine[] = [];
  let left = 0;
  let right = 0;
  for (const part of changes) {
    const chunk = part.value.replace(/\n$/, "").split("\n");
    // diffLines 在末尾换行时可能产生空段；保留有意义的空行，去掉尾部伪空串。
    const rows = part.value.endsWith("\n") && chunk[chunk.length - 1] === ""
      ? chunk.slice(0, -1)
      : chunk;
    for (const text of rows) {
      if (part.added) {
        right += 1;
        lines.push({ kind: "add", text, right });
      } else if (part.removed) {
        left += 1;
        lines.push({ kind: "remove", text, left });
      } else {
        left += 1;
        right += 1;
        lines.push({ kind: "equal", text, left, right });
      }
    }
  }
  return lines;
}

/** 「只看变化」：保留增删行，并在相邻变化块之间保留一行上下文分隔用的 equal（可选：直接滤掉 equal）。 */
export function filterChangedLines(lines: readonly DiffLine[], onlyChanged: boolean): DiffLine[] {
  if (!onlyChanged) return [...lines];
  return lines.filter(line => line.kind !== "equal");
}
