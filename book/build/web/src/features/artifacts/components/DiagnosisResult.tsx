import { useState } from "react";
import type { Diagnosis } from "../../../../../src/contracts/diagnosis.js";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  DIAGNOSIS_EMPTY_ISSUES,
  DIAGNOSIS_REFERENCE_NOTICE,
  DIAGNOSIS_REWORK_LABEL,
  SEVERITY_LABELS,
  type DiagnosisSeverity,
  dimensionLabel,
  formatReadScope,
  sortIssuesBySeverity,
} from "../lib/diagnosis-display.js";

export function DiagnosisResult({
  diagnosis,
  busy,
  reworkDisabledReason,
  onRework,
}: {
  diagnosis: Diagnosis;
  busy: boolean;
  reworkDisabledReason: string | null;
  onRework: (issueIds: string[], note: string) => Promise<boolean>;
}) {
  const issues = sortIssuesBySeverity(diagnosis.issues);
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function toggle(id: string) {
    setSelected(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  }

  async function handleRework() {
    if (!selected.length || busy || submitting || reworkDisabledReason) return;
    setSubmitting(true);
    try {
      const ok = await onRework(selected, note);
      if (ok) {
        setSelected([]);
        setNote("");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const actionBusy = busy || submitting;
  const reworkBlocked = Boolean(reworkDisabledReason) || actionBusy || selected.length === 0;

  return (
    <section className="space-y-2 text-xs" aria-label="诊断结果">
      <p className="text-muted-foreground bg-muted/40 rounded px-2 py-1">{DIAGNOSIS_REFERENCE_NOTICE}</p>
      <p className="text-foreground leading-relaxed whitespace-pre-wrap break-words">{diagnosis.summary}</p>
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
                <label className="flex items-start gap-2 cursor-pointer">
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
                      <span className="font-medium text-foreground">{issue.issue_id}</span>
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

      {issues.length > 0 ? (
        <div className="space-y-2 pt-1">
          <Textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            maxLength={8000}
            rows={2}
            disabled={actionBusy}
            placeholder="可再补一句意见（可选）"
            className="resize-none text-xs"
            aria-label="诊断返工补充意见"
          />
          <Button
            type="button"
            size="sm"
            className="h-7.5 text-ui font-medium"
            disabled={reworkBlocked}
            title={reworkDisabledReason ?? (selected.length ? DIAGNOSIS_REWORK_LABEL : "请先勾选问题")}
            onClick={() => { void handleRework(); }}
          >
            {DIAGNOSIS_REWORK_LABEL}
          </Button>
          {reworkDisabledReason ? (
            <p className="text-muted-foreground">{reworkDisabledReason}</p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
