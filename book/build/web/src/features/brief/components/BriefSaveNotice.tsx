import type { Stage } from "@contracts";
import type { ProjectDetail } from "@server/protocol";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { nextActionStage, stageNames } from "@/features/artifacts";

/** 保存成功提示；若下游待更新可跳到对应工序。 */
export function BriefSaveNotice({
  savedVersion,
  project,
  runnableStages,
  onOpenStage,
  onDismiss,
}: {
  savedVersion: number;
  project: ProjectDetail | null;
  runnableStages: readonly Stage[];
  onOpenStage: (stage: Stage) => void;
  onDismiss: () => void;
}) {
  const staleStages = project
    ? (["story", "script", "bible", "board"] as const).filter(
      stage => project.stages[stage]?.status === "stale",
    )
    : [];
  const next = project ? nextActionStage(project, runnableStages) : null;
  const jump = next && staleStages.includes(next) ? next : staleStages[0];

  return (
    <Alert variant="success">
      <AlertTitle>已保存为 v{savedVersion}</AlertTitle>
      {staleStages.length > 0 && (
        <AlertDescription className="mt-1 flex flex-wrap items-center gap-2 text-xs">
          <span>下游工序已变为待更新：{staleStages.map(s => stageNames[s]).join("、")}</span>
          {jump && (
            <Button type="button" size="sm" variant="outline" className="h-6 text-2xs"
              onClick={() => onOpenStage(jump)}>
              查看{stageNames[jump]}
            </Button>
          )}
        </AlertDescription>
      )}
      <Button type="button" size="sm" variant="ghost" className="mt-1 h-6 text-2xs" onClick={onDismiss}>
        关闭
      </Button>
    </Alert>
  );
}
