import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Stage } from "../../../../../src/contracts/index.js";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useProject } from "@/features/sessions";
import { runRecordsQuery } from "@/features/runs";
import { stageNames } from "../lib/presentation.js";
import { DiagnosisPanel } from "./DiagnosisPanel";
import { type DiagnosisSelectionPayload } from "./DiagnosisResult";
import { RunSummaryCard } from "./RunSummaryCard";
import { VersionReviewSummary } from "./run-checks/VersionReviewSummary";
import { RunRecordDetail } from "./run-checks/RunRecordDetail";
import { RunRecordList } from "./run-checks/RunRecordList";

export type { DiagnosisSelectionPayload };

export type RunChecksDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  target: { stage: Stage; version: number | null };
  onOpenRunRecord?: (recordId: string) => void;
  onSelectDiagnosisIssues?: (payload: DiagnosisSelectionPayload) => void;
  project?: ProjectDetail | null;
};

export function RunChecksContent({
  projectId,
  target,
  onOpenRunRecord,
  onSelectDiagnosisIssues,
  project,
  open = true,
}: RunChecksDrawerProps) {
  const projectQuery = useProject(open ? projectId : undefined);
  const currentProject = project ?? projectQuery.data ?? null;
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);

  const runsQuery = useQuery({
    ...runRecordsQuery(projectId, open),
    enabled: Boolean(projectId) && open,
  });

  const stageState = currentProject?.stages[target.stage];
  const reviewStatus = target.version !== null
    ? (stageState?.reviews?.[target.version]?.status ?? (stageState?.adopted_version === target.version ? "adopted" : "pending"))
    : null;

  const now = runsQuery.dataUpdatedAt || Date.now();
  const records = runsQuery.data?.records ?? [];

  return (
    <>
      <SheetHeader className="p-4 border-b border-border/60">
        <SheetTitle className="text-sm font-semibold text-foreground">
          运行与检查
        </SheetTitle>
        <SheetDescription className="sr-only">
          当前版本的检查、诊断与项目运行记录
        </SheetDescription>
      </SheetHeader>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        <section className="space-y-3" aria-label="本版检查">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">
              本版检查
            </h3>
            {target.version !== null ? (
              <span className="text-xs text-muted-foreground">
                {stageNames[target.stage]} v{target.version}
              </span>
            ) : null}
          </div>

          <VersionReviewSummary
            stage={target.stage}
            version={target.version}
            project={currentProject}
          />

          {target.version !== null ? (
            <DiagnosisPanel
              projectId={projectId}
              stage={target.stage}
              version={target.version}
              reviewStatus={reviewStatus}
              onSelectDiagnosisIssues={onSelectDiagnosisIssues}
              className="space-y-2.5 pt-2 text-xs border-t border-border/60"
            />
          ) : null}
        </section>

        <div className="border-t border-border/60" role="separator" />

        <section className="space-y-3" aria-label="运行记录">
          <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">
            运行记录
          </h3>

          {selectedRecordId ? (
            <RunRecordDetail
              projectId={projectId}
              recordId={selectedRecordId}
              onBack={() => setSelectedRecordId(null)}
            />
          ) : (
            <div className="space-y-4">
              <RunSummaryCard
                project={currentProject}
                stage={target.stage}
                running={currentProject?.running}
                implemented={true}
                rows={[]}
                defaultOpen={false}
                allowAdopted={true}
                className="border-t-0 pt-0"
              />

              <div className="space-y-2">
                <span className="text-2xs font-medium text-muted-foreground uppercase tracking-wider block">
                  全部运行
                </span>

                {runsQuery.isError ? (
                  <p role="alert" className="text-xs text-destructive">
                    运行记录读取失败：{runsQuery.error.message}
                  </p>
                ) : null}

                {runsQuery.isLoading && !runsQuery.data ? (
                  <p className="text-xs text-muted-foreground">正在读取运行记录…</p>
                ) : null}

                {runsQuery.data?.truncated ? (
                  <p className="text-2xs text-muted-foreground">
                    运行记录已截断，仅显示最近记录
                  </p>
                ) : null}

                {records.length > 0 ? (
                  <RunRecordList
                    records={records}
                    now={now}
                    onSelect={recordId => {
                      onOpenRunRecord?.(recordId);
                      setSelectedRecordId(recordId);
                    }}
                  />
                ) : !runsQuery.isLoading ? (
                  <p className="text-xs text-muted-foreground">暂无运行记录</p>
                ) : null}
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

export function RunChecksDrawer(props: RunChecksDrawerProps) {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-md flex flex-col p-0 gap-0"
        aria-label="运行与检查抽屉"
      >
        <RunChecksContent {...props} />
      </SheetContent>
    </Sheet>
  );
}
