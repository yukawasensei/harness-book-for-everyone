import { ArrowLeftRight } from "lucide-react";
import type { WorkspaceDiffVersion, WorkspaceEvent, WorkspaceSnapshot } from "@server/protocol";
import { AgentOrb } from "@/components/common/AgentOrb";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { WorkspaceApiError } from "@/lib/api/workspace-files";
import { cn } from "@/lib/utils";
import { useFileDiffQuery } from "../hooks/use-workspace-files";
import { buildDiffVersionOptions, resolveDefaultDiffPair } from "../lib/diff-options";
import { parseUnifiedDiff } from "../lib/unified-diff";

function diffSummary(rows: ReturnType<typeof parseUnifiedDiff>): string {
  const added = rows.filter(row => row.kind === "add").length;
  const removed = rows.filter(row => row.kind === "remove").length;
  return added + removed === 0 ? "无差异" : `+${added} −${removed} 行`;
}

export function FileDiffView({
  projectId,
  path,
  explicitBase,
  explicitTarget,
  snapshots,
  events,
  onChangePair,
}: {
  projectId: string;
  path: string;
  explicitBase?: WorkspaceDiffVersion;
  explicitTarget?: WorkspaceDiffVersion;
  snapshots: readonly WorkspaceSnapshot[];
  events: readonly WorkspaceEvent[] | undefined;
  onChangePair: (base: WorkspaceDiffVersion, target: WorkspaceDiffVersion) => void;
}) {
  const defaults = resolveDefaultDiffPair(snapshots, events, path);
  const base = explicitBase ?? defaults?.base ?? null;
  const target = explicitTarget ?? defaults?.target ?? null;
  const options = buildDiffVersionOptions(snapshots, events, path, base ?? undefined, target ?? undefined);
  const baseOption = base ? options.find(opt => opt.value === base) : undefined;
  const targetOption = target ? options.find(opt => opt.value === target) : undefined;
  const diffQuery = useFileDiffQuery(projectId, path, base, target);

  if (!base || !target) {
    return (
      <div className="rounded-lg border border-border/70 bg-paper p-6 text-center text-xs text-muted-foreground">
        暂无历史快照或运行轮次可用于对比。完成一次 agent 修改或采用快照后可在此查看 diff。
      </div>
    );
  }

  const rows = diffQuery.data ? parseUnifiedDiff(diffQuery.data.patch) : [];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border/80 bg-paper px-3 py-2 text-xs">
        <label className="flex items-center gap-1.5 text-muted-foreground">
          <span>基线</span>
          <select
            aria-label="对比基线版本"
            value={base}
            title={baseOption?.title}
            onChange={e => onChangePair(e.target.value as WorkspaceDiffVersion, target)}
            className="h-7 max-w-52 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            {options.map(opt => (
              <option key={opt.value} value={opt.value} title={opt.title}>{opt.label}</option>
            ))}
          </select>
        </label>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7"
          aria-label="对调基线与目标"
          onClick={() => onChangePair(target, base)}
        >
          <ArrowLeftRight className="size-3.5" />
        </Button>

        <label className="flex items-center gap-1.5 text-muted-foreground">
          <span>目标</span>
          <select
            aria-label="对比目标版本"
            value={target}
            title={targetOption?.title}
            onChange={e => onChangePair(base, e.target.value as WorkspaceDiffVersion)}
            className="h-7 max-w-52 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            {options.map(opt => (
              <option key={opt.value} value={opt.value} title={opt.title}>{opt.label}</option>
            ))}
          </select>
        </label>

        {diffQuery.data && (
          <span
            className="ml-auto text-2xs text-muted-foreground"
            title={`${diffQuery.data.before_hash ? diffQuery.data.before_hash.slice(0, 7) : "无文件"} → ${diffQuery.data.after_hash ? diffQuery.data.after_hash.slice(0, 7) : "已删除"}`}
          >
            {diffSummary(rows)}
          </span>
        )}
      </div>

      {diffQuery.isLoading ? (
        <div className="flex items-center gap-2 rounded-lg border border-border/70 bg-paper p-4 text-xs text-muted-foreground">
          <AgentOrb size="sm" />
          <span>正在计算差异…</span>
        </div>
      ) : diffQuery.error ? (
        <Alert variant="destructive">
          {diffQuery.error instanceof WorkspaceApiError && diffQuery.error.status === 404
            ? "两侧版本中均不存在该文件。"
            : diffQuery.error instanceof Error
              ? diffQuery.error.message
              : "读取文件对比失败"}
        </Alert>
      ) : !diffQuery.data?.patch.trim() ? (
        <div className="rounded-lg border border-border/70 bg-paper p-6 text-center text-xs text-muted-foreground">
          两个版本内容一致，没有差异。
        </div>
      ) : (
        <div className="overflow-auto rounded-lg border border-border/80 bg-paper font-mono text-xs">
          {rows.map((row, idx) =>
            row.kind === "hunk" ? (
              <div
                key={idx}
                className="border-y border-border/60 bg-muted/40 px-3 py-1 text-2xs text-muted-foreground first:border-t-0"
              >
                {row.text}
              </div>
            ) : (
              <div
                key={idx}
                className={cn(
                  "flex px-2 py-0.5 leading-relaxed",
                  row.kind === "add" && "bg-success/10",
                  row.kind === "remove" && "bg-destructive/10",
                )}
              >
                <span className="w-8 shrink-0 select-none pr-2 text-right text-muted-foreground">
                  {row.oldLine ?? ""}
                </span>
                <span className="w-8 shrink-0 select-none pr-2 text-right text-muted-foreground">
                  {row.newLine ?? ""}
                </span>
                <span className="w-4 shrink-0 select-none text-muted-foreground">
                  {row.kind === "add" ? "+" : row.kind === "remove" ? "-" : " "}
                </span>
                <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                  {row.segments
                    ? row.segments.map((seg, sIdx) => (
                        <span
                          key={sIdx}
                          className={cn(
                            seg.changed && row.kind === "add" && "bg-success-subtle text-success-text",
                            seg.changed && row.kind === "remove" && "bg-destructive-subtle text-destructive-text",
                          )}
                        >
                          {seg.text}
                        </span>
                      ))
                    : row.text || " "}
                </span>
              </div>
            ),
          )}
        </div>
      )}
    </div>
  );
}
