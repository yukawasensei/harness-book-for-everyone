export type RunTone = "success" | "warning" | "destructive" | "muted";
export type StopReasonInfo = { label: string; shortLabel: string; tone: RunTone };
export const STOP_REASONS: Record<string, StopReasonInfo> = {
  draft_written: { label: "已交稿，等你审阅", shortLabel: "已交稿", tone: "success" },
  directions_proposed: { label: "等你选方向", shortLabel: "待选方向", tone: "success" },
  brief_suggested: { label: "简报建议已生成，等你确认", shortLabel: "已起草", tone: "success" },
  diagnosis_submitted: { label: "检查完成", shortLabel: "已诊断", tone: "success" },
  no_draft: { label: "这次没有交稿", shortLabel: "没交稿", tone: "warning" },
  no_brief_suggestion: { label: "这次没有生成简报建议", shortLabel: "没起草", tone: "warning" },
  no_diagnosis: { label: "这次没有生成检查结果", shortLabel: "没诊断", tone: "warning" },
  aborted: { label: "已中断", shortLabel: "已中断", tone: "muted" },
  interrupted: { label: "服务重启，已中断", shortLabel: "已中断", tone: "warning" },
  max_turns: { label: "这次生成已到次数上限", shortLabel: "到上限", tone: "warning" },
  model_error: { label: "AI 请求失败", shortLabel: "出错", tone: "destructive" },
  runtime_error: { label: "生成出错，已停止", shortLabel: "出错", tone: "destructive" },
  timeout: { label: "等待太久，已停止", shortLabel: "已超时", tone: "warning" },
  completed: { label: "已完成", shortLabel: "已完成", tone: "success" },
  structure_failure: { label: "内容格式未通过检查", shortLabel: "格式错", tone: "warning" },
  stop: { label: "回复完成", shortLabel: "已回复", tone: "success" },
  toolUse: { label: "等待继续", shortLabel: "待继续", tone: "warning" },
  length: { label: "内容太长，已停止", shortLabel: "超长停", tone: "warning" },
  error: { label: "AI 回复出错", shortLabel: "出错", tone: "destructive" },
};
export function stopReason(reason: string | null | undefined): StopReasonInfo {
  if (reason && Object.hasOwn(STOP_REASONS, reason)) return STOP_REASONS[reason]!;
  if (reason) return { label: "已停止", shortLabel: "已停止", tone: "muted" };
  return { label: "尚无结束记录", shortLabel: "未结束", tone: "muted" };
}
