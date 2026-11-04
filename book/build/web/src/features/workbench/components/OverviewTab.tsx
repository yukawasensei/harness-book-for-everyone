import type { Stage } from "../../../../../src/contracts/index.js";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { StatusIndicator } from "@/components/common/StatusIndicator";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import {
  PROCESS_STAGES,
  allStagesAdopted,
  nextActionStage,
  stageNames,
} from "@/features/artifacts";
import { cn } from "@/lib/utils";
import { processStatusForStage } from "../lib/build-tree";
import { stageIcons } from "../lib/stage-icons";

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
        <Alert variant="success" className="mb-3 font-medium">
          全流程已完成 · 四阶段产物均已采用
        </Alert>
      ) : null}

      <ul className="grid gap-2">
        {PROCESS_STAGES.map(({ stage, label }, index) => {
          const Icon = stageIcons[stage];
          const status = processStatusForStage(project, stage);
          const adopted = project?.stages[stage].adopted_version;
          const pending = project ? pendingVersionLabel(project, stage) : "无";
          const hint = nextHint(project, stage, runnableStages);
          const isNext = Boolean(hint);

          return (
            <li key={stage}>
              <button
                type="button"
                onClick={() => onOpenStage(stage)}
                className="w-full text-left"
              >
                <Card
                  className={cn(
                    "border-border/80 gap-0 rounded-lg py-0 shadow-xs transition-colors hover:bg-accent/40",
                    isNext && "ring-primary/40 ring-1",
                  )}
                >
                  <CardContent className="flex flex-col gap-1.5 p-3">
                    <div className="flex items-center gap-2">
                      <Icon className="text-muted-foreground size-4 shrink-0" aria-hidden />
                      <span className="text-foreground text-sm font-medium">
                        {index + 1}. {label}
                      </span>
                      <StatusIndicator
                        value={{ kind: "process", status }}
                        className="ml-auto"
                      />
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
                  </CardContent>
                </Card>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
