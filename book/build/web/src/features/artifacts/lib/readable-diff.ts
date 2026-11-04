import { diffArrays, diffChars } from "diff";
import { diffTextLines, type DiffLine } from "@/lib/json-diff";
import type { TextGroup } from "./readable-text";

export type GroupDiff = Omit<TextGroup, "lines"> & { lines: DiffLine[] };

/** 用稳定 ID 对齐场次/条目；移动按删除+新增展示，避免漏掉顺序变化。 */
export function diffTextGroups(before: TextGroup[], after: TextGroup[]) {
  const oldGroups = new Map(before.map(group => [group.id, group]));
  const newGroups = new Map(after.map(group => [group.id, group]));
  const changed: GroupDiff[] = [];
  const unchanged: GroupDiff[] = [];
  for (const part of diffArrays(before.map(group => group.id), after.map(group => group.id))) {
    for (const id of part.value) {
      const oldGroup = part.added ? undefined : oldGroups.get(id);
      const newGroup = part.removed ? undefined : newGroups.get(id);
      const group = newGroup ?? oldGroup!;
      const text = (item?: TextGroup) => item ? `${item.lines.join("\n")}\n` : "";
      const lines = diffTextLines(text(oldGroup), text(newGroup));
      const result = { ...group, lines };
      (lines.some(line => line.kind !== "equal") ? changed : unchanged).push(result);
    }
  }
  return { changed, unchanged };
}

export type InlinePart = { text: string; changed: boolean };
export type InlineDiffLine = DiffLine & { parts: InlinePart[] };

/** 同一变化块中的删/增行按位置配对，中文按字符标亮；整行新增/删除全亮。 */
export function inlineDiffLines(lines: readonly DiffLine[]): InlineDiffLine[] {
  const result: InlineDiffLine[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (line.kind === "equal") {
      result.push({ ...line, parts: [{ text: line.text, changed: false }] });
      index++;
      continue;
    }
    const block: InlineDiffLine[] = [];
    while (index < lines.length && lines[index].kind !== "equal") {
      const row = lines[index++];
      block.push({ ...row, parts: [{ text: row.text, changed: true }] });
    }
    const removed = block.filter(row => row.kind === "remove");
    const added = block.filter(row => row.kind === "add");
    for (let pair = 0; pair < Math.min(removed.length, added.length); pair++) {
      const changes = diffChars(removed[pair].text, added[pair].text);
      const parts = (kind: "remove" | "add") => changes
        .filter(part => kind === "remove" ? !part.added : !part.removed)
        .map(part => ({ text: part.value, changed: Boolean(part.added || part.removed) }));
      removed[pair].parts = parts("remove");
      added[pair].parts = parts("add");
    }
    result.push(...block);
  }
  return result;
}
