import type { Brief } from "@contracts";
import type { TimelineItem } from "@server/protocol";
import { endpoints } from "@/lib/api";
import { cloneBrief, emptyBrief, sanitizeBriefForSave } from "./draft";
import { normalizeBrief } from "./normalize-brief";

/** 契约 questions 无字段关联；回答一律写成「问题：答案」追加到 must_include，来源 user。 */
export function answerLine(question: string, answer: string): string {
  return `${question}：${answer}`;
}

export function applyQuestionAnswer(brief: Brief | null, question: string, answer: string): Brief {
  const base = brief ? cloneBrief(normalizeBrief(brief)) : emptyBrief();
  const prefix = `${question}：`;
  const rest = base.must_include.filter(item => !item.startsWith(prefix));
  return {
    ...base,
    must_include: [...rest, answerLine(question, answer)],
    sources: { ...base.sources, must_include: "user" },
  };
}

export function saveQuestionAnswer(projectId: string, brief: Brief | null, question: string, answer: string) {
  return endpoints.projects.brief.put(projectId, sanitizeBriefForSave(applyQuestionAnswer(brief, question, answer)));
}

export function isQuestionAnswered(brief: Brief | null | undefined, question: string): boolean {
  const prefix = `${question}：`;
  return (brief?.must_include ?? []).some(item => item.startsWith(prefix));
}

export function answeredOption(brief: Brief | null | undefined, question: string): string | null {
  const prefix = `${question}：`;
  const hit = (brief?.must_include ?? []).find(item => item.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : null;
}

/** 中栏最近一条用户点子（倒序扫描 user_message）。 */
export function latestUserIdea(items: readonly TimelineItem[]): string {
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i]!;
    if (item.kind === "user_message" && item.text.trim()) return item.text.trim();
  }
  return "";
}

/** 统计来源为 suggested 的字段数（含 visual_style 子字段）。 */
export function countSuggestedFields(brief: Brief | null | undefined): number {
  if (!brief) return 0;
  let count = 0;
  for (const [key, value] of Object.entries(brief.sources)) {
    if (key === "visual_style" && value && typeof value === "object") {
      for (const source of Object.values(value as Record<string, unknown>)) {
        if (source === "suggested") count += 1;
      }
      continue;
    }
    if (value === "suggested") count += 1;
  }
  return count;
}
