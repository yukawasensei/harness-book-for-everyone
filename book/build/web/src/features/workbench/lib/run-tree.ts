import type { RunRecordsResponse } from "@server/protocol";
import { stageNames } from "@/features/artifacts";
import { stopReason } from "@/features/runs";
import { runRecordTabId } from "./tabs";
import type { TreeNode } from "./build-tree";

export const RUNS_FOLDER_ID = "run-records";
export function relativeRunTime(at: string, now: number): string {
  const delta = Math.max(0, now - Date.parse(at));
  if (!Number.isFinite(delta)) return "时间未知";
  if (delta < 60000) return "刚刚";
  if (delta < 3600000) return `${Math.floor(delta / 60000)}分钟前`;
  if (delta < 86400000) return `${Math.floor(delta / 3600000)}小时前`;
  return `${Math.floor(delta / 86400000)}天前`;
}
export function buildRunTree(data?: RunRecordsResponse, notice = "展开后读取运行记录", now = Date.now()): TreeNode {
  return {
    id: RUNS_FOLDER_ID, kind: "folder", label: "运行记录", openable: false, expandable: true,
    children: data?.records.length ? data.records.map(record => ({
      id: runRecordTabId(record.id), kind: "run", record, openable: true,
      label: `${record.stage ? stageNames[record.stage] : "工序未知"} · ${relativeRunTime(record.started_at, now)}`,
    })) : [{ id: "runs:notice", kind: "run-notice", label: data ? "暂无运行记录" : notice, openable: false }],
  };
}
/** 清单结束原因也参与文件筛选。 */
export function runSearchText(node: TreeNode): string {
  return node.record ? `${node.record.id} ${stopReason(node.record.stop_reason).label} ${node.record.has_errors ? "错误" : ""}` : "";
}
