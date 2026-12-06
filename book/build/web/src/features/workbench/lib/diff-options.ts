import type { WorkspaceDiffVersion, WorkspaceEvent, WorkspaceSnapshot } from "@server/protocol";
import { formatLocalDateTime } from "@/lib/format/date-time";

export interface DiffVersionOption {
  value: WorkspaceDiffVersion;
  label: string;
  title?: string;
  group: "workspace" | "snapshot" | "run" | "change";
}

const shortTimeFormatter = new Intl.DateTimeFormat("zh-CN", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function formatShortTime(value: string | number | Date | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Map(shortTimeFormatter.formatToParts(date).map(part => [part.type, part.value]));
  const hour = parts.get("hour");
  const minute = parts.get("minute");
  return hour && minute ? `${hour}:${minute}` : null;
}

function formatFallbackDiffOption(version: WorkspaceDiffVersion): DiffVersionOption {
  if (version.startsWith("snapshot:")) {
    return {
      value: version,
      label: "历史快照",
      title: `快照 ID：${version.slice("snapshot:".length)}`,
      group: "snapshot",
    };
  }
  if (version.startsWith("run:") && version.endsWith(":before")) {
    return {
      value: version,
      label: "指定轮次开始前",
      title: `轮次 ID：${version.slice(4, -":before".length)}`,
      group: "run",
    };
  }
  if (version.startsWith("run:") && version.endsWith(":after")) {
    return {
      value: version,
      label: "指定轮次结束后",
      title: `轮次 ID：${version.slice(4, -":after".length)}`,
      group: "run",
    };
  }
  if (version.startsWith("change:") && version.endsWith(":before")) {
    return {
      value: version,
      label: "指定改动前",
      title: `改动 ID：${version.slice(7, -":before".length)}`,
      group: "change",
    };
  }
  if (version.startsWith("change:") && version.endsWith(":after")) {
    return {
      value: version,
      label: "指定改动后",
      title: `改动 ID：${version.slice(7, -":after".length)}`,
      group: "change",
    };
  }
  return { value: version, label: "指定版本", title: version, group: "change" };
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

  // 后端 snapshots 按最新在前返回；按时间升序编 #1..#N，保留最新在前的展示顺序
  const snapshotIndex = new Map<string, number>();
  const orderedSnapshots = snapshots
    .map((snap, idx) => ({ snap, idx, ts: Date.parse(snap.created_at) }))
    .sort((a, b) => {
      const aValid = !Number.isNaN(a.ts);
      const bValid = !Number.isNaN(b.ts);
      if (aValid && bValid && a.ts !== b.ts) return a.ts - b.ts;
      return b.idx - a.idx;
    });
  orderedSnapshots.forEach(({ snap }, pos) => {
    snapshotIndex.set(snap.id, pos + 1);
  });

  for (const snap of snapshots) {
    const hasFile = snap.files.some(f => f.path === path);
    const num = snapshotIndex.get(snap.id) ?? 1;
    const time = formatShortTime(snap.created_at);
    const full = formatLocalDateTime(snap.created_at);
    push({
      value: `snapshot:${snap.id}`,
      label: `快照 #${num}${time ? ` · ${time}` : ""}${hasFile ? "" : " · 无此文件"}`,
      title: `快照 ID：${snap.id}${full !== "时间未知" ? `（${full}）` : ""}`,
      group: "snapshot",
    });
  }

  if (events?.length) {
    const touchedRuns = new Set<string>();
    const allRuns: string[] = [];
    const runIndex = new Map<string, number>();
    const runStartAt = new Map<string, string>();
    const runEndAt = new Map<string, string>();
    let changeSeq = 0;

    for (const ev of events) {
      if (ev.run_id) {
        if (!runIndex.has(ev.run_id)) {
          runIndex.set(ev.run_id, runIndex.size + 1);
          runStartAt.set(ev.run_id, ev.at);
        }
        if (ev.type === "run_started") {
          runStartAt.set(ev.run_id, ev.at);
          if (!allRuns.includes(ev.run_id)) allRuns.push(ev.run_id);
        }
        runEndAt.set(ev.run_id, ev.at);
      }
      if (ev.type === "file_changed" && ev.data.path === path) {
        if (ev.run_id) touchedRuns.add(ev.run_id);
        changeSeq += 1;
        const time = formatShortTime(ev.at);
        const full = formatLocalDateTime(ev.at);
        const title = `改动 ID：${ev.data.change_id}${full !== "时间未知" ? `（${full}）` : ""}`;
        push({
          value: `change:${ev.data.change_id}:before`,
          label: `第 ${changeSeq} 次改动前${time ? ` · ${time}` : ""}`,
          title,
          group: "change",
        });
        push({
          value: `change:${ev.data.change_id}:after`,
          label: `第 ${changeSeq} 次改动后${time ? ` · ${time}` : ""}`,
          title,
          group: "change",
        });
      }
    }
    const runList = [...(touchedRuns.size ? touchedRuns : allRuns)].reverse();
    for (const runId of runList) {
      const num = runIndex.get(runId) ?? 1;
      const startIso = runStartAt.get(runId);
      const endIso = runEndAt.get(runId);
      const startTime = formatShortTime(startIso);
      const endTime = formatShortTime(endIso);
      const startFull = formatLocalDateTime(startIso);
      const endFull = formatLocalDateTime(endIso);
      push({
        value: `run:${runId}:before`,
        label: `第 ${num} 轮开始前${startTime ? ` · ${startTime}` : ""}`,
        title: `轮次 ID：${runId}${startFull !== "时间未知" ? `（${startFull}）` : ""}`,
        group: "run",
      });
      push({
        value: `run:${runId}:after`,
        label: `第 ${num} 轮结束后${endTime ? ` · ${endTime}` : ""}`,
        title: `轮次 ID：${runId}${endFull !== "时间未知" ? `（${endFull}）` : ""}`,
        group: "run",
      });
    }
  }

  for (const extra of [explicitBase, explicitTarget]) {
    if (extra && !seen.has(extra)) {
      push(formatFallbackDiffOption(extra));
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
