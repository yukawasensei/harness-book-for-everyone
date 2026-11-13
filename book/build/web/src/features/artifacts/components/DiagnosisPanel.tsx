import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Stage } from "../../../../../src/contracts/index.js";
import type { ReviewStatus } from "../../../../../src/workflow/index.js";
import { endpoints, queryKeys } from "@/lib/api";
import { formatLocalDateTime } from "@/lib/format/date-time.js";
import { Button } from "@/components/ui/button";
import {
  canShowDiagnosisButton,
  DIAGNOSIS_START_LABEL,
} from "../lib/diagnosis-display.js";
import { submitDiagnosisRework } from "../lib/diagnosis-rework.js";
import { DiagnosisResult, type DiagnosisSelectionPayload } from "./DiagnosisResult";

export type DiagnosisPanelProps = {
  projectId: string;
  stage: Stage;
  version: number | null;
  reviewStatus?: ReviewStatus | null;
  busy?: boolean;
  runReason?: string | null;
  onStart?: () => Promise<boolean>;
  onRework?: (body: {
    diagnosis_id: string;
    diagnosis_issue_ids: string[];
    note?: string;
  }) => Promise<boolean>;
  onRevise?: () => void;
  onSelectDiagnosisIssues?: (payload: DiagnosisSelectionPayload) => void;
  className?: string;
};

export function DiagnosisPanel({
  projectId,
  stage,
  version,
  reviewStatus = null,
  busy = false,
  runReason = null,
  onStart,
  onRework,
  onRevise,
  onSelectDiagnosisIssues,
  className,
}: DiagnosisPanelProps) {
  if (version === null || !canShowDiagnosisButton(reviewStatus)) return null;
  return (
    <DiagnosisPanelBody
      projectId={projectId}
      stage={stage}
      version={version}
      busy={busy}
      runReason={runReason}
      onStart={onStart}
      onRework={onRework}
      onRevise={onRevise}
      onSelectDiagnosisIssues={onSelectDiagnosisIssues}
      className={className}
    />
  );
}

function DiagnosisPanelBody({
  projectId, stage, version, busy, runReason, onStart, onRework, onRevise, onSelectDiagnosisIssues, className,
}: {
  projectId: string;
  stage: Stage;
  version: number;
  busy: boolean;
  runReason: string | null;
  onStart?: () => Promise<boolean>;
  onRework?: (body: {
    diagnosis_id: string;
    diagnosis_issue_ids: string[];
    note?: string;
  }) => Promise<boolean>;
  onRevise?: () => void;
  onSelectDiagnosisIssues?: (payload: DiagnosisSelectionPayload) => void;
  className?: string;
}) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.diagnosis(projectId, stage, version),
    queryFn: ({ signal }) => endpoints.projects.diagnosis(projectId, stage, version, signal),
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (!busy) void query.refetch();
  }, [busy]); // eslint-disable-line react-hooks/exhaustive-deps -- 仅在运行结束后刷新诊断

  useEffect(() => {
    setSelectedId(null);
  }, [projectId, stage, version]);

  const history = query.data?.history ?? [];
  const latest = query.data?.latest ?? null;
  const active = (selectedId ? history.find(item => item.id === selectedId) : null) ?? latest;
  const diagnosis = active?.diagnosis ?? null;
  const startDisabled = busy || starting;
  const reworkDisabledReason = busy ? "项目正在运行或提交操作，请稍候。" : runReason;

  async function handleStart() {
    if (startDisabled) return;
    setStarting(true);
    try {
      if (onStart ? await onStart() : true) {
        if (!onStart) {
          await endpoints.projects.startDiagnosis(projectId, stage, version);
        }
        await client.invalidateQueries({ queryKey: queryKeys.diagnosis(projectId, stage, version) });
      }
    } finally {
      setStarting(false);
    }
  }

  return (
    <div
      className={className ?? "space-y-2.5 border-t border-border/60 pt-3 text-xs"}
      aria-label="模型诊断"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-ui font-semibold text-foreground">模型诊断</h3>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-8 text-ui font-medium cursor-pointer"
          disabled={startDisabled}
          title={busy ? "项目正在运行，请稍候。" : DIAGNOSIS_START_LABEL}
          onClick={() => { void handleStart(); }}
        >
          {DIAGNOSIS_START_LABEL}
        </Button>
      </div>

      {query.isError ? (
        <p role="alert" className="text-destructive">
          诊断记录读取失败：{query.error.message}
        </p>
      ) : null}

      {history.length > 1 ? (
        <label className="flex flex-wrap items-center gap-2 text-muted-foreground">
          <span>历史诊断</span>
          <select
            className="border-border/80 bg-background max-w-full rounded-md border min-h-list-row px-2 py-1 text-ui text-foreground"
            value={active?.id ?? ""}
            onChange={e => setSelectedId(e.target.value || null)}
            aria-label="切换历史诊断"
          >
            {[...history].reverse().map((item, index) => (
              <option key={item.id} value={item.id}>
                {formatLocalDateTime(item.at)} · {item.diagnosis?.issues.length ?? 0} 个问题
                {index === 0 ? "（最新）" : ""}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {active && !diagnosis ? (
        <p className="text-muted-foreground">
          本次诊断未产出清单（{active.stop_reason}
          {active.errors.length ? `：${active.errors.join("；")}` : ""}）。
        </p>
      ) : null}

      {diagnosis ? (
        <DiagnosisResult
          key={active!.id}
          diagnosis={diagnosis}
          diagnosisId={active!.id}
          busy={busy || starting}
          reworkDisabledReason={reworkDisabledReason}
          onSelectDiagnosisIssues={onSelectDiagnosisIssues}
          onRework={onRework && onRevise ? ((issueIds, note) => submitDiagnosisRework(
            { diagnosisId: active!.id, issueIds, note },
            onRework,
            onRevise,
          )) : undefined}
        />
      ) : !query.isLoading && !latest ? (
        <p className="text-muted-foreground">尚未诊断此版本。结果仅供参考，不是评分。</p>
      ) : null}
    </div>
  );
}
