import { MoreHorizontal, Star, RefreshCw, CheckCircle, Layers, Download, Trash2, ListChecks, Play } from "lucide-react";
import type { Stage } from "../../../../../src/contracts/index.js";
import { stageNames } from "../lib/presentation.js";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type MoreReviewActions = {
  discardDisabled?: boolean;
  discardTitle?: string;
  onDiscard?: () => void;
};

export function MoreActionsMenu({
  busy,
  hasVersion,
  isStale,
  stage,
  runReason,
  reassembleReason,
  hasRating,
  onOpenRating,
  onRun,
  onConfirmValid,
  onReassemble,
  onExport,
  review,
  onOpenRunChecks,
}: {
  busy?: boolean;
  hasVersion: boolean;
  isStale?: boolean;
  stage: Stage;
  runReason: string | null;
  reassembleReason: string | null;
  hasRating?: boolean;
  onOpenRating: () => void;
  onRun: () => void;
  onConfirmValid: () => void;
  onReassemble: () => void;
  onExport: () => void;
  review?: MoreReviewActions;
  onOpenRunChecks?: () => void;
}) {
  const busyReason = busy ? "项目正在运行或提交操作，请稍候。" : null;
  const runDisabled = Boolean(busyReason ?? runReason);
  const reassembleDisabled = stage !== "board" || Boolean(busyReason ?? reassembleReason);

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex">
            <DropdownMenuTrigger asChild>
              <Button type="button" size="sm" variant="ghost" className="h-7 gap-1 px-2 text-xs text-secondary-foreground hover:text-foreground" aria-label="更多操作">
                <MoreHorizontal className="size-3.5" aria-hidden />
                <span>更多</span>
              </Button>
            </DropdownMenuTrigger>
          </span>
        </TooltipTrigger>
        <TooltipContent>更多操作</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem disabled={!onOpenRunChecks} onClick={onOpenRunChecks} className="gap-2 text-ui">
          <ListChecks className="size-3.5 shrink-0" /><span>运行与检查</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs">操作</DropdownMenuLabel>
        {review?.onDiscard && (
          <DropdownMenuItem disabled={review.discardDisabled || !hasVersion} title={review.discardTitle} onClick={review.onDiscard} className="gap-2 text-ui">
            <Trash2 className="size-3.5 shrink-0" />
            <span>丢弃此版本</span>
          </DropdownMenuItem>
        )}
        {stage === "board" && (
          <DropdownMenuItem disabled={!hasVersion || busy} onClick={onExport} className="gap-2 text-ui">
            <Download className="size-3.5 shrink-0" />
            <span>导出分镜板</span>
          </DropdownMenuItem>
        )}
        {!isStale && (
          <DropdownMenuItem disabled={runDisabled} onClick={onRun} title={busyReason ?? runReason ?? `继续写${stageNames[stage]}`} className="gap-2 text-ui">
            <Play className="size-3.5 shrink-0" />
            <span>继续写{stageNames[stage]}</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem disabled={!hasVersion || busy} onClick={onOpenRating} className="gap-2 text-ui">
          <Star className="size-3.5 shrink-0" />
          <span>{hasRating ? "修改评分" : "产物评分"}</span>
        </DropdownMenuItem>

        {isStale && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs text-warning-text">待更新处理</DropdownMenuLabel>
            <DropdownMenuItem disabled={runDisabled} onClick={onRun} title={busyReason ?? runReason ?? "使用当前上游重新创作，生成新版本"} className="gap-2 text-ui">
              <RefreshCw className="size-3.5 shrink-0" />
              <span>返工运行</span>
            </DropdownMenuItem>
            <DropdownMenuItem disabled={Boolean(busyReason)} onClick={onConfirmValid} title={busyReason ?? runReason ?? "填写理由，保留内容并更新来源"} className="gap-2 text-ui">
              <CheckCircle className="size-3.5 shrink-0" />
              <span>确认仍然有效</span>
            </DropdownMenuItem>
            {stage === "board" && (
              <DropdownMenuItem disabled={reassembleDisabled} onClick={onReassemble} title={busyReason ?? reassembleReason ?? "沿用镜头部分、更新固定设定，不调用模型"} className="gap-2 text-ui">
                <Layers className="size-3.5 shrink-0" />
                <span>重新拼装</span>
              </DropdownMenuItem>
            )}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
