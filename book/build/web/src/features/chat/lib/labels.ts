import type {
  WorkspaceCheck,
  WorkspaceDiffVersion,
  WorkspaceStopReason,
} from "@server/protocol";
import { formatLocalDateTime } from "@/lib/format/date-time.js";

export interface OpenFileTabRequest {
  path: string;
  mode: "preview" | "diff";
  base?: WorkspaceDiffVersion;
  target?: WorkspaceDiffVersion;
}

export const TOOL_LABELS: Record<string, string> = {
  list_dir: "查看目录",
  read_file: "读取文件",
  write_file: "写入文件",
  edit_file: "修改文件",
  delete_file: "删除文件",
  search_files: "搜索文件",
  check: "校验内容",
  assemble_board: "拼装分镜",
  ask_user: "发起提问",
  deliver: "提交交稿",
};

export const SCOPE_LABELS: Record<string, string> = {
  brief: "简报",
  story: "故事",
  script: "剧本",
  bible: "设定集",
  board: "分镜",
  all: "全部工作区",
};

export const CHECK_STATUS_LABELS: Record<WorkspaceCheck["status"], string> = {
  unchecked: "未校验",
  ok: "校验通过",
  warning: "存在警告",
  error: "存在错误",
};

export const STOP_REASON_LABELS: Record<WorkspaceStopReason, string> = {
  stop: "已完成",
  waiting_for_user: "等待回答",
  awaiting_review: "等待审阅",
  aborted: "已停止",
  max_turns: "达到步数上限",
  length: "输出达到上限",
  error: "执行出错",
  interrupted: "运行已中断",
};

export function getToolDisplayLabel(tool: string, rawTitle?: string): string {
  if (TOOL_LABELS[tool]) return TOOL_LABELS[tool];
  if (rawTitle && /[\u3400-\u9fff]/.test(rawTitle)) return rawTitle;
  return rawTitle || tool;
}

export function getScopeDisplayLabel(scope: string): string {
  return SCOPE_LABELS[scope] ?? scope;
}

export function getStopReasonLabel(reason?: WorkspaceStopReason): string {
  return reason ? (STOP_REASON_LABELS[reason] ?? reason) : "";
}

/** 格式化单轮运行耗时，如 2m31s / 18s / <1s。 */
export function formatRunDuration(durationMs?: number): string {
  if (durationMs === undefined || !Number.isFinite(durationMs) || durationMs < 0) return "";
  if (durationMs < 1000) return "<1s";
  const totalSeconds = Math.round(durationMs / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return seconds > 0 ? `${minutes}m${seconds}s` : `${minutes}m`;
}

/** 格式化单步耗时，如 420ms / 1.8s。 */
export function formatStepDuration(durationMs?: number): string {
  if (durationMs === undefined || !Number.isFinite(durationMs) || durationMs <= 0) return "";
  if (durationMs < 1000) return `${Math.round(durationMs)}ms`;
  return `${(durationMs / 1000).toFixed(1)}s`;
}

export function formatFileAction(
  beforeHash: string | null,
  afterHash: string | null,
): "新建" | "删除" | "修改" {
  if (beforeHash === null && afterHash !== null) return "新建";
  if (beforeHash !== null && afterHash === null) return "删除";
  return "修改";
}

/** 当天消息显示 HH:mm，非当天显示完整中文日期时间；full 始终保留完整日期用于 title。 */
export function formatChatMessageTime(
  value: string | number | Date | null | undefined,
  now: Date = new Date(),
): { label: string; full: string } {
  const full = formatLocalDateTime(value);
  if (full === "时间未知") return { label: full, full };
  const date = value instanceof Date ? value : new Date(value as string | number);
  if (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  ) {
    const spaceIndex = full.indexOf(" ");
    return { label: spaceIndex >= 0 ? full.slice(spaceIndex + 1) : full, full };
  }
  return { label: full, full };
}
