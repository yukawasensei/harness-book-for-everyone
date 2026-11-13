import type { RunRecordSummary } from "../../../../../../src/server/protocol.js";
import { RunStatus } from "@/features/runs";
import { stageNames } from "../../lib/presentation.js";

function relativeRunTime(at: string, now: number): string {
  const delta = Math.max(0, now - Date.parse(at));
  if (!Number.isFinite(delta)) return "时间未知";
  if (delta < 60000) return "刚刚";
  if (delta < 3600000) return `${Math.floor(delta / 60000)}分钟前`;
  if (delta < 86400000) return `${Math.floor(delta / 3600000)}小时前`;
  return `${Math.floor(delta / 86400000)}天前`;
}

export function RunRecordList({
  records,
  now,
  onSelect,
}: {
  records: RunRecordSummary[];
  now: number;
  onSelect: (recordId: string) => void;
}) {
  return (
    <ul className="space-y-1.5" aria-label="全部运行列表">
      {records.map(record => {
        const stageName = record.stage ? stageNames[record.stage] : "工序未知";
        const timeStr = relativeRunTime(record.started_at, now);
        return (
          <li key={record.id}>
            <button
              type="button"
              onClick={() => onSelect(record.id)}
              className="min-h-list-row w-full text-left rounded px-2.5 py-1.5 hover:bg-muted/50 transition-colors flex items-center justify-between gap-2 text-ui border border-border/40 cursor-pointer"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-1.5 font-medium text-foreground">
                  <span>{stageName}</span>
                  {record.target_version ? (
                    <span className="text-muted-foreground font-normal">
                      v{record.target_version}
                    </span>
                  ) : null}
                  <span className="text-muted-foreground font-normal text-2xs">
                    · {timeStr}
                  </span>
                </div>
                {record.duration_ms !== null ? (
                  <div className="text-xs text-muted-foreground">
                    耗时 {(record.duration_ms / 1000).toFixed(1)} 秒
                    {record.scan_truncated ? " · 扫描截断" : ""}
                  </div>
                ) : null}
              </div>
              <RunStatus
                reason={record.stop_reason}
                hasErrors={record.has_errors}
                compact
              />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
