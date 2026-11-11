import { AlertTriangle, Info, Layers } from "lucide-react";
import type { Stage } from "../../../../../../src/contracts/index.js";
import type { ProjectDetail } from "../../../../../../src/server/protocol.js";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

const BOARD_UPSTREAM = ["story", "script", "bible"] as const satisfies readonly Stage[];

/** 只在全部来源明确对齐且上游已采用时显示可采用提示。 */
export function boardBasedOnLatest(project: ProjectDetail | null | undefined, version: number | null): boolean {
  if (version === null || !project) return false;
  const basis = project.provenance?.board?.[version]?.based_on;
  return Boolean(basis && basis.brief === project.brief?.current_version && BOARD_UPSTREAM.every(s =>
    project.stages[s].status === "adopted" && project.stages[s].adopted_version !== null
      && basis[s] === project.stages[s].adopted_version));
}

export function BoardStaleBanner({
  onReassemble,
  disabled,
  disabledReason,
  basedOnLatest,
}: {
  onReassemble?: () => void;
  disabled?: boolean;
  disabledReason?: string | null;
  /** 当前查看版本的 based_on 已与采用中的上游一致（如刚拼装出的新版） */
  basedOnLatest?: boolean;
}) {
  if (basedOnLatest) {
    return (
      <Alert
        variant="info"
        aria-label="待更新提醒"
        className="flex items-start gap-2.5 border border-info/40 [&>svg]:static [&>svg]:left-auto [&>svg]:top-auto [&>svg+div]:translate-y-0"
      >
        <Info className="size-4 shrink-0" />
        <AlertTitle className="min-w-0 flex-1 text-foreground">
          已带入最新设定集外观，审阅后采用即可。
        </AlertTitle>
      </Alert>
    );
  }

  return (
    <Alert
      variant="warning"
      aria-label="待更新提醒"
      className="flex flex-wrap items-start gap-x-2.5 gap-y-2 border border-warning/40 [&>svg]:static [&>svg]:left-auto [&>svg]:top-auto [&>svg+div]:translate-y-0"
    >
      <AlertTriangle className="size-4 shrink-0" />
      <div className="min-w-0 flex-1 basis-48 space-y-1">
        <AlertTitle className="text-foreground">
          设定集已更新（如修改了角色或场景外观），当前分镜板使用的是旧外观描述。
        </AlertTitle>
        <AlertDescription className="text-muted-foreground text-xs leading-relaxed">
          保留各镜头的景别、动作与镜头描写，由程序直接代入最新设定集外观生成新版本。此步不调用 AI，生成后仍需你采用确认。
        </AlertDescription>
      </div>
      <Button
        type="button"
        size="sm"
        disabled={disabled || !onReassemble}
        title={disabledReason ?? undefined}
        onClick={() => onReassemble?.()}
        className="h-8 shrink-0 gap-1.5 px-3 text-xs"
      >
        <Layers className="size-3.5" />
        <span>重新拼装</span>
      </Button>
    </Alert>
  );
}
