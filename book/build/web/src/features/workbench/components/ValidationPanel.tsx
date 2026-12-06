import { AlertCircle, CheckCircle2 } from "lucide-react";
import type { WorkspaceCheck } from "@server/protocol";
import { cn } from "@/lib/utils";

export function ValidationPanel({
  check,
  onJumpToLine,
}: {
  check: WorkspaceCheck;
  onJumpToLine?: (line: number) => void;
}) {
  if (check.status === "unchecked" && check.issues.length === 0) return null;

  if (check.status === "ok" && check.issues.length === 0) {
    return (
      <div
        className="flex shrink-0 items-center gap-1.5 border-t border-border bg-background px-3 py-1.5 text-xs text-adopted-text"
        aria-label="校验结果"
      >
        <CheckCircle2 className="size-3.5 shrink-0" aria-hidden />
        <span>校验通过</span>
      </div>
    );
  }

  return (
    <section
      aria-label="校验问题列表"
      className="max-h-44 shrink-0 overflow-y-auto border-t border-border bg-background px-3 py-2 space-y-1.5"
    >
      <div className="flex items-center gap-1.5 text-xs font-medium">
        <AlertCircle
          className={cn(
            "size-3.5 shrink-0",
            check.status === "error" ? "text-error-text" : "text-pending-text",
          )}
          aria-hidden
        />
        <span className={check.status === "error" ? "text-error-text" : "text-pending-text"}>
          {check.status === "error" ? "校验未通过" : "校验警告"}（{check.issues.length}）
        </span>
      </div>

      <ul className="space-y-1.5">
        {check.issues.map((issue, index) => (
          <li
            key={index}
            className="rounded-md border border-border/70 bg-paper px-2.5 py-1.5 text-xs space-y-0.5"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  "font-medium",
                  issue.severity === "error" ? "text-error-text" : "text-pending-text",
                )}
              >
                {issue.severity === "error" ? "错误" : "警告"}
              </span>
              {issue.line !== undefined && (
                onJumpToLine ? (
                  <button
                    type="button"
                    onClick={() => onJumpToLine(issue.line!)}
                    className="rounded bg-muted px-1 py-0.5 font-mono text-2xs text-foreground hover:bg-accent"
                  >
                    第 {issue.line} 行
                  </button>
                ) : (
                  <span className="font-mono text-2xs text-muted-foreground">第 {issue.line} 行</span>
                )
              )}
              {issue.field && (
                <span className="font-mono text-2xs text-muted-foreground">{issue.field}</span>
              )}
              <span className="text-foreground">{issue.message}</span>
            </div>
            {issue.hint && (
              <p className="text-muted-foreground">修改建议：{issue.hint}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
