import { diffChars, diffLines, parsePatch } from "diff";

export interface DiffSegment {
  text: string;
  changed: boolean;
}

export interface DiffRow {
  kind: "context" | "add" | "remove" | "hunk";
  oldLine?: number;
  newLine?: number;
  text: string;
  segments?: DiffSegment[];
}

function annotatePairedBlocks(rows: DiffRow[]): DiffRow[] {
  const result = rows.map(row => ({ ...row }));
  let i = 0;
  while (i < result.length) {
    if (result[i]!.kind !== "remove") {
      i += 1;
      continue;
    }
    const removeStart = i;
    while (i < result.length && result[i]!.kind === "remove") i += 1;
    const removeEnd = i;
    const addStart = i;
    while (i < result.length && result[i]!.kind === "add") i += 1;
    const addEnd = i;
    const pairCount = Math.min(removeEnd - removeStart, addEnd - addStart);
    for (let k = 0; k < pairCount; k += 1) {
      const rem = result[removeStart + k]!;
      const add = result[addStart + k]!;
      const parts = diffChars(rem.text, add.text);
      rem.segments = parts
        .filter(p => !p.added)
        .map(p => ({ text: p.value, changed: Boolean(p.removed) }));
      add.segments = parts
        .filter(p => !p.removed)
        .map(p => ({ text: p.value, changed: Boolean(p.added) }));
    }
  }
  return result;
}

export function parseUnifiedDiff(patch: string): DiffRow[] {
  if (!patch.trim()) return [];
  const parsed = parsePatch(patch);
  const rows: DiffRow[] = [];
  for (const file of parsed) {
    for (const hunk of file.hunks) {
      rows.push({
        kind: "hunk",
        text: `@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@`,
      });
      let oldLine = hunk.oldStart;
      let newLine = hunk.newStart;
      for (const raw of hunk.lines) {
        const marker = raw[0];
        const text = raw.slice(1);
        if (marker === "-") {
          rows.push({ kind: "remove", oldLine, text });
          oldLine += 1;
        } else if (marker === "+") {
          rows.push({ kind: "add", newLine, text });
          newLine += 1;
        } else if (marker === " ") {
          rows.push({ kind: "context", oldLine, newLine, text });
          oldLine += 1;
          newLine += 1;
        }
      }
    }
  }
  return annotatePairedBlocks(rows);
}

export function buildLocalDiffRows(before: string, after: string): DiffRow[] {
  const parts = diffLines(before, after);
  const rows: DiffRow[] = [];
  let oldLine = 1;
  let newLine = 1;
  for (const part of parts) {
    const rawLines = part.value.replace(/\n$/, "").split("\n");
    const lines =
      part.value.endsWith("\n") && rawLines[rawLines.length - 1] === ""
        ? rawLines.slice(0, -1)
        : rawLines;
    for (const text of lines) {
      if (part.removed) {
        rows.push({ kind: "remove", oldLine, text });
        oldLine += 1;
      } else if (part.added) {
        rows.push({ kind: "add", newLine, text });
        newLine += 1;
      } else {
        rows.push({ kind: "context", oldLine, newLine, text });
        oldLine += 1;
        newLine += 1;
      }
    }
  }
  return annotatePairedBlocks(rows);
}
