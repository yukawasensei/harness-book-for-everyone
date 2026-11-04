import type { Stage } from "../../../../../src/contracts/index.js";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import {
  PROCESS_STAGES,
  allStagesAdopted,
  nextActionStage,
  processStatusLabel,
  stageNames,
} from "@/features/artifacts";
import { cn } from "@/lib/utils";
import { stageIcons } from "../lib/stage-icons";

function statusTone(status: string): string {
  switch (status) {
    case "进行中":
    case "待审阅":
      return "text-primary";
    case "已采用":
      return "text-success";
    case "待更新":
      return "text-warning";
    default:
      return "text-muted-foreground";
  }
}

function nextHint(
  project: ProjectDetail | null,
  stage: Stage,
  runnableStages: readonly Stage[],
): string | null {
  if (!project) return null;
  if (project.running?.stage === stage) return "正在生成…";
  if (nextActionStage(project, runnableStages) !== stage) return null;
  switch (project.stages[stage].status) {
    case "pending_review":
      return "下一步：审阅并采用";
    case "ready":
      return "下一步：运行生成";
    case "stale":
      return "下一步：更新产物";
    default:
      return "下一步";
  }
}

function pendingVersionLabel(project: ProjectDetail, stage: Stage): string {
  const state = project.stages[stage];
  if (state.status !== "pending_review" || !state.versions.length) return "无";
  const latest = state.versions[state.versions.length - 1];
  return `v${latest}`;
}

export function OverviewTab({
  project,
  runnableStages,
  onOpenStage,
}: {
  project: ProjectDetail | null;
  runnableStages: readonly Stage[];
  onOpenStage: (stage: Stage) => void;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto p-3" aria-label="工序总览">
      <div className="mb-3">
        <h2 className="text-foreground text-sm font-semibold">工序总览</h2>
        <p className="text-muted-foreground mt-0.5 text-xs">四道工序的状态与当前版本，点卡片打开对应标签。</p>
      </div>

      {project && allStagesAdopted(project) ? (
        <p className="text-success bg-success/10 mb-3 rounded-md px-3 py-1.5 text-xs font-medium" role="status">
          全流程已完成 · 四阶段产物均已采用
        </p>
      ) : null}

      <ul className="grid gap-2">
        {PROCESS_STAGES.map(({ stage, label }, index) => {
          const Icon = stageIcons[stage];
          const status = processStatusLabel(
            project ? { stages: project.stages, running: project.running } : null,
            stage,
          );
          const adopted = project?.stages[stage].adopted_version;
          const pending = project ? pendingVersionLabel(project, stage) : "无";
          const hint = nextHint(project, stage, runnableStages);
          const isNext = Boolean(hint);

          return (
            <li key={stage}>
              <button
                type="button"
                onClick={() => onOpenStage(stage)}
                className={cn(
                  "border-border/80 bg-card hover:bg-accent/40 flex w-full flex-col gap-1.5 rounded-lg border p-3 text-left transition-colors",
                  isNext && "ring-primary/40 ring-1",
                )}
              >
                <div className="flex items-center gap-2">
                  <Icon className="text-muted-foreground size-4 shrink-0" aria-hidden />
                  <span className="text-foreground text-sm font-medium">
                    {index + 1}. {label}
                  </span>
                  <span className={cn("ml-auto text-xs", statusTone(status))}>{status}</span>
                </div>
                <dl className="text-muted-foreground grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px]">
                  <div className="flex gap-1">
                    <dt>当前采用</dt>
                    <dd className="text-foreground">{adopted != null ? `v${adopted}` : "无"}</dd>
                  </div>
                  <div className="flex gap-1">
                    <dt>待审</dt>
                    <dd className="text-foreground">{pending}</dd>
                  </div>
                </dl>
                {hint ? (
                  <p className="text-primary text-[11px]">{hint}</p>
                ) : (
                  <p className="text-muted-foreground/80 text-[11px]">打开{stageNames[stage]}标签</p>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
