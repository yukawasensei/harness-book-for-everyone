export type RunTone = "success" | "warning" | "destructive" | "muted";
export const STOP_REASONS: Record<string, { label: string; tone: RunTone }> = {
  draft_written: { label: "已交稿，等你审阅", tone: "success" },
  directions_proposed: { label: "等你选方向", tone: "success" },
  brief_suggested: { label: "简报建议已生成，等你确认", tone: "success" },
  diagnosis_submitted: { label: "检查完成", tone: "success" },
  no_draft: { label: "这次没有交稿", tone: "warning" },
  no_brief_suggestion: { label: "这次没有生成简报建议", tone: "warning" },
  no_diagnosis: { label: "这次没有生成检查结果", tone: "warning" },
  aborted: { label: "已中断", tone: "muted" },
  interrupted: { label: "服务重启，已中断", tone: "warning" },
  max_turns: { label: "这次生成已到次数上限", tone: "warning" },
  model_error: { label: "AI 请求失败", tone: "destructive" },
  runtime_error: { label: "生成出错，已停止", tone: "destructive" },
  timeout: { label: "等待太久，已停止", tone: "warning" },
  completed: { label: "已完成", tone: "success" },
  structure_failure: { label: "内容格式未通过检查", tone: "warning" },
  stop: { label: "回复完成", tone: "success" },
  toolUse: { label: "等待继续", tone: "warning" },
  length: { label: "内容太长，已停止", tone: "warning" },
  error: { label: "AI 回复出错", tone: "destructive" },
};
export function stopReason(reason: string | null | undefined) {
  return (reason && Object.hasOwn(STOP_REASONS, reason) && STOP_REASONS[reason]) || { label: reason ? "已停止" : "尚无结束记录", tone: "muted" as const };
}
