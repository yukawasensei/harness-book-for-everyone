import { useState } from "react";
import type { Diagnosis } from "../../../../../src/contracts/diagnosis.js";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DIAGNOSIS_EMPTY_ISSUES,
  DIAGNOSIS_REFERENCE_NOTICE,
  SEVERITY_LABELS,
  type DiagnosisSeverity,
  dimensionLabel,
  formatReadScope,
  sortIssuesBySeverity,
} from "../lib/diagnosis-display.js";

export type DiagnosisSelectionPayload = {
  diagnosis_id: string;
  issue_ids: string[];
  count: number;
  issue_count?: number;
};

export type DiagnosisResultProps = {
  diagnosis: Diagnosis;
  diagnosisId?: string;
  busy?: boolean;
  reworkDisabledReason?: string | null;
  onSelectIssues?: (issueIds: string[]) => void;
  onSelectDiagnosisIssues?: (payload: DiagnosisSelectionPayload) => void;
  defaultSelected?: string[];
  /** @deprecated U03: 已删除界面返工按钮 */
  onRework?: (issueIds: string[], note: string) => Promise<boolean>;
};

export function DiagnosisResult({
  diagnosis,
  diagnosisId,
  busy = false,
  reworkDisabledReason = null,
  onSelectIssues,
  onSelectDiagnosisIssues,
  defaultSelected = [],
}: DiagnosisResultProps) {
  const issues = sortIssuesBySeverity(diagnosis.issues);
  const [selected, setSelected] = useState<string[]>(defaultSelected);

  function toggle(id: string) {
    setSelected(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  }

  const actionBusy = busy;

  return (
    <section className="space-y-2 text-xs" aria-label="诊断结果">
      <p className="text-muted-foreground bg-muted/40 rounded px-2 py-1">{DIAGNOSIS_REFERENCE_NOTICE}</p>
      <p className="text-foreground text-sm whitespace-pre-wrap break-words">{diagnosis.summary}</p>
      <p className="text-muted-foreground">{formatReadScope(diagnosis.read_scope)}</p>

      {issues.length === 0 ? (
        <p className="text-muted-foreground">{DIAGNOSIS_EMPTY_ISSUES}</p>
      ) : (
        <ul className="space-y-2.5" aria-label="诊断问题列表">
          {issues.map(issue => {
            const severity = issue.severity as DiagnosisSeverity;
            const checked = selected.includes(issue.issue_id);
            return (
              <li key={issue.issue_id} className="rounded-md bg-muted/30 p-3 space-y-1.5">
                <label className="flex min-h-list-row items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 accent-primary shrink-0"
                    checked={checked}
                    disabled={actionBusy}
                    onChange={() => toggle(issue.issue_id)}
                    aria-label={`选择 ${issue.issue_id}`}
                  />
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="text-ui font-medium text-foreground">{issue.issue_id}</span>
                      <Badge
                        variant={severity === "blocker" ? "destructive" : severity === "major" ? "warning" : "secondary"}
                        className="text-xs"
                      >
                        {SEVERITY_LABELS[severity] ?? issue.severity}
                      </Badge>
                      <Badge variant="outline" className="text-xs font-normal">
                        {dimensionLabel(issue.dimension)}
                      </Badge>
                    </span>
                    <span className="text-muted-foreground block">位置：{issue.location}</span>
                  </span>
                </label>
                <blockquote className="border-border/70 text-muted-foreground border-l-2 pl-2 whitespace-pre-wrap break-words">
                  {issue.quote}
                </blockquote>
                <p><span className="text-muted-foreground">问题：</span>{issue.problem}</p>
                <p><span className="text-muted-foreground">病因：</span>{issue.cause}</p>
                <p><span className="text-muted-foreground">处方：</span>{issue.fix}</p>
              </li>
            );
          })}
        </ul>
      )}

      {issues.length > 0 && selected.length > 0 ? (
        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="text-muted-foreground">已选 {selected.length} 个问题</span>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-8 text-ui font-medium cursor-pointer"
            disabled={actionBusy}
            onClick={() => {
              const payload: DiagnosisSelectionPayload = {
                diagnosis_id: diagnosisId ?? "",
                issue_ids: selected,
                count: selected.length,
                issue_count: selected.length,
              };
              onSelectDiagnosisIssues?.(payload);
              onSelectIssues?.(selected);
            }}
          >
            带入输入框
          </Button>
        </div>
      ) : null}

      {reworkDisabledReason ? (
        <p className="text-muted-foreground">{reworkDisabledReason}</p>
      ) : null}
    </section>
  );
}
