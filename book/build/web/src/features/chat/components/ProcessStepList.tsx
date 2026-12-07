import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Circle, FileDiff } from "lucide-react";
import { AgentOrb } from "@/components/common/AgentOrb";
import { formatWorkspaceIssue } from "@/lib/format/validation-errors";
import { cn } from "@/lib/utils";
import type {
  ProcessErrorItem,
  ProcessToolStep,
  ProcessValidationItem,
} from "../lib/aggregate-timeline";
import {
  CHECK_STATUS_LABELS,
  formatFileAction,
  formatStepDuration,
  getScopeDisplayLabel,
  getToolDisplayLabel,
  type OpenFileTabRequest,
} from "../lib/labels";
import type { FileChangeRow } from "../lib/process-file-changes";

function isAlertValidation(item: ProcessValidationItem): boolean {
  return item.check.status === "error" || item.check.status === "warning";
}

function ValidationBlock({ item }: { item: ProcessValidationItem }) {
  const { check, scope } = item;
  const scopeLabel = getScopeDisplayLabel(scope);
  const statusLabel = CHECK_STATUS_LABELS[check.status];
  const toneClass =
    check.status === "error"
      ? "border-error-border bg-error-subtle/60 text-error-text"
      : "border-pending-border bg-pending-subtle/60 text-pending-text";

  return (
    <div className={cn("mt-1 rounded-md border px-2.5 py-1.5 text-xs", toneClass)}>
      <div className="flex items-center justify-between gap-2 font-medium">
        <span>{scopeLabel}校验</span>
        <span>{statusLabel}</span>
      </div>
      {check.issues.length > 0 ? (
        <ul className="mt-1 space-y-1">
          {check.issues.map((issue, idx) => {
            const { message, hint } = formatWorkspaceIssue(issue);
            return (
              <li key={`${issue.path}:${idx}`} className="leading-relaxed">
                <span className="font-mono text-2xs">
                  {issue.path}
                  {issue.line ? `:${issue.line}` : ""}
                </span>{" "}
                <span>{message}</span>
                {hint ? (
                  <span className="text-muted-foreground block text-2xs">
                    建议：{hint}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function StepIcon({ status }: { status: ProcessToolStep["status"] }) {
  if (status === "running") return <AgentOrb size={12} aria-label="执行中" />;
  if (status === "succeeded") return <CheckCircle2 className="text-adopted-text size-3.5 shrink-0" aria-hidden />;
  if (status === "failed") return <AlertCircle className="text-error-text size-3.5 shrink-0" aria-hidden />;
  return <Circle className="text-muted-foreground size-3.5 shrink-0" aria-hidden />;
}

export function ProcessStepList({
  steps,
  fileChanges,
  validations,
  errors,
  onOpenFileTab,
  footer,
}: {
  steps: readonly ProcessToolStep[];
  fileChanges: readonly FileChangeRow[];
  validations: readonly ProcessValidationItem[];
  errors: readonly ProcessErrorItem[];
  onOpenFileTab?: (request: OpenFileTabRequest) => void;
  footer?: ReactNode;
}) {
  return (
    <div className="border-hairline mt-2 ml-2 space-y-2.5 border-l pl-3.5 text-xs">
      {steps.length > 0 ? (
        <ul className="space-y-1.5">
          {steps.map(step => {
            const label = getToolDisplayLabel(step.tool, step.title);
            const dur = formatStepDuration(step.durationMs);
            return (
              <li key={step.stepId} className="space-y-1">
                <div className="flex items-center gap-2 text-foreground/90">
                  <StepIcon status={step.status} />
                  <span className={cn("shrink-0", step.status === "failed" && "text-error-text")}>
                    {label}
                  </span>
                  {step.detail ? (
                    <span className="text-muted-foreground min-w-0 truncate font-mono text-2xs">
                      {step.detail}
                    </span>
                  ) : null}
                  {step.validations
                    .filter(item => !isAlertValidation(item))
                    .map((item, idx) => (
                      <span key={idx} className="text-muted-foreground shrink-0 text-2xs">
                        · {getScopeDisplayLabel(item.scope)}{CHECK_STATUS_LABELS[item.check.status]}
                      </span>
                    ))}
                  {dur ? (
                    <span className="text-muted-foreground ml-auto shrink-0 font-mono text-2xs tabular-nums">
                      {dur}
                    </span>
                  ) : null}
                </div>
                {step.errorMessage ? (
                  <p className="text-error-text pl-5 text-xs">{step.errorMessage}</p>
                ) : null}
                {step.validations.filter(isAlertValidation).map((item, idx) => (
                  <div key={idx} className="pl-5">
                    <ValidationBlock item={item} />
                  </div>
                ))}
              </li>
            );
          })}
        </ul>
      ) : null}

      {fileChanges.length > 0 ? (
        <div className="space-y-1">
          <div className="text-muted-foreground text-2xs font-medium">文件改动</div>
          <ul className="space-y-1">
            {fileChanges.map(change => {
              const action = formatFileAction(change.beforeHash, change.afterHash);
              return (
                <li key={change.path} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => onOpenFileTab?.(change.diff)}
                    className="hover:bg-accent flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-left transition-colors duration-fast"
                  >
                    <FileDiff className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
                    <span className="bg-surface-2 text-secondary-foreground shrink-0 rounded px-1.5 py-0.5 text-2xs">
                      {action}
                    </span>
                    <span className="text-foreground min-w-0 flex-1 truncate font-mono text-xs">
                      {change.path}
                    </span>
                    <span className="text-muted-foreground shrink-0 text-2xs">查看对比</span>
                  </button>
                  {change.validations.map((item, idx) => (
                    <div key={idx} className="pl-2">
                      <ValidationBlock item={item} />
                    </div>
                  ))}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {validations.map((item, idx) => (
        <ValidationBlock key={`val-${idx}`} item={item} />
      ))}

      {errors.map((err, idx) => (
        <div
          key={`err-${idx}`}
          className="border-error-border bg-error-subtle/60 text-error-text flex items-start gap-2 rounded-md border px-2.5 py-1.5"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 break-words">{err.message}</span>
        </div>
      ))}
      {footer ? <div className="pt-0.5">{footer}</div> : null}
    </div>
  );
}
