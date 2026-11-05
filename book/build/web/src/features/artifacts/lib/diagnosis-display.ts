import type { Diagnosis } from "../../../../../src/contracts/diagnosis.js";
import type { ReviewStatus } from "../../../../../src/workflow/index.js";
import { SCORE_LABELS, type Dimension } from "../../../../../src/project/ratings.js";
import { stageNames } from "./presentation.js";

export const SEVERITY_ORDER = ["blocker", "major", "minor"] as const;
export type DiagnosisSeverity = (typeof SEVERITY_ORDER)[number];

export const SEVERITY_LABELS: Record<DiagnosisSeverity, string> = {
  blocker: "阻断",
  major: "重要",
  minor: "次要",
};

export const DIAGNOSIS_REFERENCE_NOTICE = "仅参考 · 由模型生成，不是评分";
export const DIAGNOSIS_EMPTY_ISSUES = "未发现问题（仅就已读范围）";
export const DIAGNOSIS_START_LABEL = "请模型诊断这一版";
export const DIAGNOSIS_REWORK_LABEL = "按选中问题返工";

/** discarded 版本不展示诊断入口。 */
export function canShowDiagnosisButton(status: ReviewStatus | null | undefined): boolean {
  return status !== "discarded";
}

export function dimensionLabel(dimension: string): string {
  return SCORE_LABELS[dimension as Dimension] ?? dimension;
}

export function sortIssuesBySeverity<T extends { severity: string; issue_id: string }>(issues: T[]): T[] {
  const rank = (severity: string) => {
    const index = SEVERITY_ORDER.indexOf(severity as DiagnosisSeverity);
    return index === -1 ? SEVERITY_ORDER.length : index;
  };
  return [...issues].sort((a, b) => {
    const bySeverity = rank(a.severity) - rank(b.severity);
    return bySeverity !== 0 ? bySeverity : a.issue_id.localeCompare(b.issue_id);
  });
}

export function formatReadScope(scope: Diagnosis["read_scope"] | undefined): string {
  if (!scope?.length) return "读取了：无";
  return `读取了：${scope.map(item => `${stageNames[item.stage]} v${item.version}`).join("、")}`;
}

export function buildDiagnosisReworkBody(input: {
  diagnosisId: string;
  issueIds: string[];
  note?: string;
}): { diagnosis_id: string; diagnosis_issue_ids: string[]; note?: string } {
  const note = input.note?.trim();
  return {
    diagnosis_id: input.diagnosisId,
    diagnosis_issue_ids: input.issueIds,
    ...(note ? { note } : {}),
  };
}
