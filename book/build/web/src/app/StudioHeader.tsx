import type { Stage } from "../../../src/contracts/index.js";
import { BrandMark } from "@/components/common/BrandMark";
import { stageNames } from "@/features/artifacts";
import { displayProjectTitle } from "@/features/sessions";

export function StudioHeader({
  projectTitle,
  runningStage,
  modeLabel,
}: {
  projectTitle?: string;
  runningStage?: Stage;
  modeLabel: string;
}) {
  return (
    <>
      <h1 className="m-0 shrink-0">
        <BrandMark size="sm" />
        <span className="sr-only">织影 Reelloom</span>
      </h1>
      {projectTitle ? (
        <span className="text-foreground truncate text-sm font-medium">{displayProjectTitle(projectTitle)}</span>
      ) : null}
      {runningStage ? (
        <span className="text-muted-foreground shrink-0 text-xs" role="status">
          正在写{stageNames[runningStage]}…
        </span>
      ) : null}
      <span className="text-muted-foreground ml-auto truncate text-xs">{modeLabel}</span>
    </>
  );
}
