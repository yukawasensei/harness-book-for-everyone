export type RunTone = "success" | "warning" | "destructive" | "muted";
export type StopReasonInfo = { label: string; shortLabel: string; tone: RunTone };
export const STOP_REASONS: Record<string, StopReasonInfo> = {
  aborted: { label: "已中断", shortLabel: "已中断", tone: "muted" },
  interrupted: { label: "服务重启，已中断", shortLabel: "已中断", tone: "warning" },
  max_turns: { label: "这次生成已到次数上限", shortLabel: "到上限", tone: "warning" },
  awaiting_review: { label: "已交稿，等你审阅", shortLabel: "已交稿", tone: "success" },
  waiting_for_user: { label: "等你回答", shortLabel: "待回答", tone: "success" },
  stop: { label: "回复完成", shortLabel: "已回复", tone: "success" },
  length: { label: "内容太长，已停止", shortLabel: "超长停", tone: "warning" },
  error: { label: "AI 回复出错", shortLabel: "出错", tone: "destructive" },
};
export function stopReason(reason: string | null | undefined): StopReasonInfo {
  if (reason && Object.hasOwn(STOP_REASONS, reason)) return STOP_REASONS[reason]!;
  if (reason) return { label: "已停止", shortLabel: "已停止", tone: "muted" };
  return { label: "尚无结束记录", shortLabel: "未结束", tone: "muted" };
}
