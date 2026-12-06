import type { WorkspaceDiffVersion, WorkspaceEvent, WorkspaceSnapshot } from "@server/protocol";
import { formatLocalDateTime } from "@/lib/format/date-time";

export interface DiffVersionOption {
  value: WorkspaceDiffVersion;
  label: string;
  group: "workspace" | "snapshot" | "run" | "change";
}

function shortId(id: string): string {
  return id.length > 8 ? id.slice(0, 8) : id;
}

export function buildDiffVersionOptions(
  snapshots: readonly WorkspaceSnapshot[],
  events: readonly WorkspaceEvent[] | undefined,
  path: string,
  explicitBase?: WorkspaceDiffVersion,
  explicitTarget?: WorkspaceDiffVersion,
): DiffVersionOption[] {
  const options: DiffVersionOption[] = [
    { value: "workspace", label: "当前工作区", group: "workspace" },
  ];
  const seen = new Set<string>(["workspace"]);
  const push = (opt: DiffVersionOption) => {
    if (seen.has(opt.value)) return;
    seen.add(opt.value);
    options.push(opt);
  };

  for (const snap of snapshots) {
    const hasFile = snap.files.some(f => f.path === path);
    const time = formatLocalDateTime(snap.created_at);
    push({
      value: `snapshot:${snap.id}`,
      label: `快照 ${shortId(snap.id)}（${time}${hasFile ? "" : " · 无此文件"}）`,
      group: "snapshot",
    });
  }

  if (events?.length) {
    const touchedRuns = new Set<string>();
    const allRuns: string[] = [];
    for (const ev of events) {
      if (ev.type === "run_started" && ev.run_id && !allRuns.includes(ev.run_id)) {
        allRuns.push(ev.run_id);
      }
      if (ev.type === "file_changed" && ev.data.path === path) {
        if (ev.run_id) touchedRuns.add(ev.run_id);
        push({
          value: `change:${ev.data.change_id}:before`,
          label: `变更 ${shortId(ev.data.change_id)} 前`,
          group: "change",
        });
        push({
          value: `change:${ev.data.change_id}:after`,
          label: `变更 ${shortId(ev.data.change_id)} 后`,
          group: "change",
        });
      }
    }
    const runList = [...(touchedRuns.size ? touchedRuns : allRuns)].reverse();
    for (const runId of runList) {
      push({ value: `run:${runId}:before`, label: `轮次 ${shortId(runId)} 开始前`, group: "run" });
      push({ value: `run:${runId}:after`, label: `轮次 ${shortId(runId)} 结束后`, group: "run" });
    }
  }

  for (const extra of [explicitBase, explicitTarget]) {
    if (extra && !seen.has(extra)) {
      push({ value: extra, label: extra, group: "change" });
    }
  }
  return options;
}

export function resolveDefaultDiffPair(
  snapshots: readonly WorkspaceSnapshot[],
  events: readonly WorkspaceEvent[] | undefined,
  path: string,
): { base: WorkspaceDiffVersion; target: WorkspaceDiffVersion } | null {
  if (snapshots.length > 0) {
    return { base: `snapshot:${snapshots[0]!.id}`, target: "workspace" };
  }
  if (events?.length) {
    for (let i = events.length - 1; i >= 0; i -= 1) {
      const ev = events[i]!;
      if (ev.type === "file_changed" && ev.data.path === path && ev.run_id) {
        return { base: `run:${ev.run_id}:before`, target: "workspace" };
      }
    }
    for (let i = events.length - 1; i >= 0; i -= 1) {
      const ev = events[i]!;
      if (ev.type === "run_started" && ev.run_id) {
        return { base: `run:${ev.run_id}:before`, target: "workspace" };
      }
    }
  }
  return null;
}
