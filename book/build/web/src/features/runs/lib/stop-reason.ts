export type RunTone = "success" | "warning" | "destructive" | "muted";
export const STOP_REASONS: Record<string, { label: string; tone: RunTone }> = {
  draft_written: { label: "已交稿", tone: "success" },
  no_draft: { label: "未生成草稿", tone: "warning" },
  aborted: { label: "已中断", tone: "muted" },
  interrupted: { label: "服务重启，已中断", tone: "warning" },
  max_turns: { label: "已达轮数上限", tone: "warning" },
  model_error: { label: "模型请求失败", tone: "destructive" },
  runtime_error: { label: "运行异常", tone: "destructive" },
};
export function stopReason(reason: string | null | undefined) {
  return (reason && Object.hasOwn(STOP_REASONS, reason) && STOP_REASONS[reason]) || { label: reason ? "未知结束原因" : "尚无结束记录", tone: "muted" as const };
}
