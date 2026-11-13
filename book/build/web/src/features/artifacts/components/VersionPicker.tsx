import { ChevronDown } from "lucide-react";
import type { Stage } from "../../../../../src/contracts/index.js";
import type { StageState } from "../../../../../src/workflow/index.js";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatLocalDateTime } from "@/lib/format/date-time.js";
import { reviewLabels, stageNames } from "../lib/presentation.js";

import type { ReviewStatus } from "../../../../../src/workflow/index.js";

function statusBadgeVariant(status: ReviewStatus): "adopted" | "pending" | "secondary" {
  if (status === "adopted") return "adopted";
  if (status === "discarded") return "secondary";
  return "pending";
}

/** 版本下拉；`compact` 时只渲染触发器与状态徽标，供稿件栏嵌入。 */
export function VersionPicker({
  project,
  stage,
  versions,
  version,
  state,
  onVersionChange,
  compact = false,
  extraActions,
}: {
  project?: ProjectDetail | null;
  stage: Stage;
  versions: number[];
  version: number | null;
  state?: StageState;
  onVersionChange: (version: number | null) => void;
  compact?: boolean;
  extraActions?: React.ReactNode;
}) {
  const currentStatus = version !== null ? (state?.reviews?.[version]?.status ?? (state?.adopted_version === version ? "adopted" : "pending")) : "pending";
  const basis = version !== null && project ? project.provenance?.[stage]?.[version]?.based_on : undefined;
  const basisText = version !== null
    ? basis
      ? `基于 ${Object.entries(basis).map(([s, v]) => `${stageNames[s as Stage]} v${v}`).join(" · ") || "无上游依赖"}`
      : "未知来源 · 此版本未记录依赖版本"
    : null;
  const confirmation = version !== null && project ? project.provenance?.[stage]?.[version]?.validity_confirmation : undefined;
  const isAdopted = state?.adopted_version === version && version !== null;

  const selectLabel = compact ? `v${version}` : `v${version} · ${reviewLabels[currentStatus]}`;
  const select = versions.length > 0 && version !== null ? (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" className={compact ? "h-7 gap-1 bg-card px-2 font-mono text-xs" : "h-8 gap-1.5 text-ui font-medium"} aria-label="选择产物版本">
          <span>{selectLabel}</span>
          <ChevronDown className="size-3.5 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-36">
        {versions.map(v => {
          const vStatus = state?.reviews?.[v]?.status ?? (state?.adopted_version === v ? "adopted" : "pending");
          return (
            <DropdownMenuItem key={v} onClick={() => onVersionChange(v)} className="justify-between text-ui">
              <span className={v === version ? "font-semibold" : undefined}>v{v} · {reviewLabels[vStatus]}</span>
              {state?.adopted_version === v && <span className="text-primary text-xs">采用中</span>}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  ) : (
    <Button variant="outline" size="sm" disabled className={compact ? "h-7 px-2 text-xs" : "h-8 text-ui"}>暂无草稿</Button>
  );

  if (compact) return <div className="flex items-center gap-2 whitespace-nowrap text-xs">
    {select}
    {version !== null && (
      <Badge variant={statusBadgeVariant(currentStatus)} className="gap-1.5 py-0.5 text-xs">
        <span className="size-1.5 rounded-full bg-current" aria-hidden />
        <span>{reviewLabels[currentStatus]}</span>
      </Badge>
    )}
  </div>;

  return (
    <div className="border-border/60 bg-card/60 space-y-2 border-b p-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {select}
          {isAdopted && (
            <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20 text-xs">
              当前采用
            </Badge>
          )}
        </div>
        {extraActions ? <div className="flex items-center gap-1.5">{extraActions}</div> : null}
      </div>
      {basisText && (
        <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span>{basisText}</span>
          {state?.adopted_version != null && !isAdopted && <span>· 当前采用：v{state.adopted_version}</span>}
        </div>
      )}
      {confirmation && (
        <div className="border-border/80 bg-muted/40 space-y-0.5 rounded-md border p-2 text-xs">
          <p className="text-foreground">有效理由：{confirmation.reason}</p>
          <p className="text-muted-foreground text-xs">
            确认时间：<time dateTime={confirmation.at}>{formatLocalDateTime(confirmation.at)}</time>
          </p>
        </div>
      )}
    </div>
  );
}
