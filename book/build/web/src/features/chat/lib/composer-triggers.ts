import type { WorkspaceEntry } from "@server/protocol";

export interface SkillOption {
  id: string;
  title: string;
  summary: string;
}

export interface TriggerMatch {
  kind: "slash" | "at";
  start: number;
  end: number;
  query: string;
}

export function matchComposerTrigger(
  textBeforeCaret: string,
  caret: number,
): TriggerMatch | null {
  const slashMatch = /(?:^|\s)(\/([^\s/@]*))$/u.exec(textBeforeCaret);
  if (slashMatch) {
    return {
      kind: "slash",
      start: caret - slashMatch[1].length,
      end: caret,
      query: slashMatch[2],
    };
  }
  const atMatch = /(?:^|\s)(@([^\s/@]*))$/u.exec(textBeforeCaret);
  if (atMatch) {
    return {
      kind: "at",
      start: caret - atMatch[1].length,
      end: caret,
      query: atMatch[2],
    };
  }
  return null;
}

export function filterSkills(skills: readonly SkillOption[], query: string): SkillOption[] {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return [...skills];
  return skills.filter(
    skill =>
      skill.id.toLocaleLowerCase().includes(q) ||
      skill.title.toLocaleLowerCase().includes(q) ||
      skill.summary.toLocaleLowerCase().includes(q),
  );
}

export function filterWorkspaceFiles(entries: readonly WorkspaceEntry[], query: string): string[] {
  const q = query.trim().toLocaleLowerCase();
  return entries
    .filter(
      entry =>
        entry.kind === "file" &&
        !entry.path.startsWith(".reelloom/") &&
        (!q || entry.path.toLocaleLowerCase().includes(q)),
    )
    .map(entry => entry.path);
}
