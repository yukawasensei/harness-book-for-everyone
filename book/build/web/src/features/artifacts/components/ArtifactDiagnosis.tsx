import type { Stage } from "../../../../../src/contracts/index.js";
import type { ReviewStatus } from "../../../../../src/workflow/index.js";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { api, endpoints } from "@/lib/api";
import { DiagnosisPanel } from "./DiagnosisPanel";
import type { DiagnosisSelectionPayload } from "./DiagnosisResult";

/** ArtifactPanel 的诊断接线：启动诊断、按问题返工并开跑。 */
export function ArtifactDiagnosis({
  id,
  path,
  project,
  stage,
  version,
  reviewStatus,
  busy,
  runReason,
  onAction,
  onExecuteRun,
  onRequestRun,
  onSelectDiagnosisIssues,
}: {
  id: string;
  path: string;
  project: ProjectDetail | null;
  stage: Stage;
  version: number | null;
  reviewStatus: ReviewStatus;
  busy: boolean;
  runReason: string | null;
  onAction: (operation: () => Promise<void>) => Promise<boolean>;
  onExecuteRun: (reviseFrom?: number, staging?: "resume" | "restart", confirmed?: boolean) => Promise<boolean>;
  onRequestRun: (reviseFrom?: number) => void;
  onSelectDiagnosisIssues?: (payload: DiagnosisSelectionPayload) => void;
}) {
  return (
    <DiagnosisPanel
      projectId={id}
      stage={stage}
      version={version}
      reviewStatus={reviewStatus}
      busy={busy}
      runReason={runReason}
      onStart={() => onAction(async () => {
        if (version === null) return;
        await endpoints.projects.startDiagnosis(id, stage, version);
      })}
      onRework={body => onAction(async () => {
        if (version === null) return;
        await api(`${path}/stages/${stage}/request-changes`, { version, ...body });
      })}
      onRevise={() => {
        if (version === null) return;
        if (project?.staging?.[stage]) {
          onRequestRun(version);
          return;
        }
        void onExecuteRun(version, undefined, true);
      }}
      onSelectDiagnosisIssues={onSelectDiagnosisIssues}
    />
  );
}
