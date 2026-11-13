import type { TranscriptItem } from "../../../../../src/server/protocol.js";
import type { TimelineRow } from "./append-event.js";
import { foldSelfCorrectionLiveRows, foldSelfCorrectionTranscript, type TranscriptLike } from "./self-correction.js";
import {
  type ToolStepItem,
  type ToolStepGroup,
  type TranscriptSegment,
  type LiveRowSegment,
  getToolDisplayName,
  extractShortSummary,
  buildStepGroupTitle,
  resolveGroupDuration,
} from "./tool-step-models.js";

function attachGroupDurations(result: Array<{ kind: string; group?: ToolStepGroup }>) {
  const toolGroups = result.filter(seg => seg.kind === "tool_group" && seg.group) as Array<{ group: ToolStepGroup }>;
  for (const { group } of toolGroups) {
    if (group.status === "running") continue;
    group.duration = resolveGroupDuration(group.steps);
  }
}

function pickStepTimes(item: {
  at?: string;
  started_at?: string;
  ended_at?: string;
  startedAt?: string;
  endedAt?: string;
}): Pick<ToolStepItem, "at" | "startedAt" | "endedAt"> {
  const startedAt =
    (typeof item.startedAt === "string" && item.startedAt) ||
    (typeof item.started_at === "string" && item.started_at) ||
    undefined;
  const endedAt =
    (typeof item.endedAt === "string" && item.endedAt) ||
    (typeof item.ended_at === "string" && item.ended_at) ||
    undefined;
  const at = typeof item.at === "string" && item.at ? item.at : undefined;
  return {
    ...(startedAt ? { startedAt } : {}),
    ...(endedAt ? { endedAt } : {}),
    ...(at ? { at } : {}),
  };
}

export function groupTranscriptItems(
  runId: string,
  transcript: TranscriptItem[] | TranscriptLike[],
  /** @deprecated 组用时改由步骤 started/ended 计算，保留参数以免调用方破坏 */
  _options?: { durationMs?: number },
): TranscriptSegment[] {
  const segments = foldSelfCorrectionTranscript(transcript);
  const result: TranscriptSegment[] = [];
  let pendingSteps: ToolStepItem[] = [];
  let selfCorrection: { reason: string; attempts: number } | undefined;
  let stepCounter = 0;
  let textCounter = 0;

  function flush() {
    if (!pendingSteps.length) return;
    const steps = pendingSteps;
    pendingSteps = [];
    const rejectedCount = steps.filter(s => s.status === "error").length;
    const isRunning = steps.some(s => s.status === "running");
    const status: ToolStepGroup["status"] = isRunning
      ? "running"
      : selfCorrection && rejectedCount > 0
      ? "warning"
      : rejectedCount > 0
      ? "error"
      : "success";
    const title = buildStepGroupTitle({ steps, status, rejectedCount, hasSelfCorrection: Boolean(selfCorrection) });
    result.push({
      kind: "tool_group",
      id: `${runId}:tool_group:${stepCounter}`,
      group: { id: `${runId}:step_group:${stepCounter}`, title, status, steps, rejectedCount, selfCorrection },
    });
    selfCorrection = undefined;
  }

  for (const seg of segments) {
    if (seg.kind === "plain") {
      for (const item of seg.items) {
        if (item.type === "text") {
          if (item.text.trim()) {
            flush();
            result.push({ kind: "text", id: `${runId}:text:${textCounter++}`, text: item.text });
          }
        } else {
          stepCounter += 1;
          pendingSteps.push({
            id: `${runId}:tool:${stepCounter}`,
            name: item.name,
            displayName: getToolDisplayName(item.name, item.label),
            status: item.ok ? "success" : "error",
            shortSummary: extractShortSummary(item.name, item.args_summary),
            args_summary: item.args_summary,
            error: item.error,
            ...pickStepTimes(item),
          });
        }
      }
    } else {
      selfCorrection = { reason: seg.reason, attempts: seg.attempts };
      for (const item of seg.items) {
        if (item.type === "tool") {
          stepCounter += 1;
          pendingSteps.push({
            id: `${runId}:tool:${stepCounter}`,
            name: item.name,
            displayName: getToolDisplayName(item.name, item.label),
            status: item.ok ? "success" : "error",
            shortSummary: extractShortSummary(item.name, item.args_summary),
            args_summary: item.args_summary,
            error: item.error,
            isSelfCorrectionRetry: item.ok,
            ...pickStepTimes(item),
          });
        }
      }
    }
  }
  flush();
  attachGroupDurations(result);
  return result;
}

export function groupLiveRows(rows: TimelineRow[]): LiveRowSegment[] {
  const segments = foldSelfCorrectionLiveRows(rows);
  const result: LiveRowSegment[] = [];
  let pendingSteps: ToolStepItem[] = [];
  let selfCorrection: { reason: string; attempts: number } | undefined;
  let groupCounter = 0;

  function flush() {
    if (!pendingSteps.length) return;
    const steps = pendingSteps;
    pendingSteps = [];
    const rejectedCount = steps.filter(s => s.status === "error").length;
    const isRunning = steps.some(s => s.status === "running");
    const status: ToolStepGroup["status"] = isRunning
      ? "running"
      : selfCorrection && rejectedCount > 0
      ? "warning"
      : rejectedCount > 0
      ? "error"
      : "success";
    const title = buildStepGroupTitle({ steps, status, rejectedCount, hasSelfCorrection: Boolean(selfCorrection) });
    result.push({
      kind: "tool_group",
      id: `live:tool_group:${groupCounter++}`,
      group: { id: `live:step_group:${groupCounter}`, title, status, steps, rejectedCount, selfCorrection },
    });
    selfCorrection = undefined;
  }

  for (const seg of segments) {
    if (seg.kind === "plain") {
      for (const row of seg.items) {
        if (row.kind === "tool") {
          pendingSteps.push({
            id: row.id,
            name: row.name,
            displayName: getToolDisplayName(row.name),
            status: row.status,
            shortSummary: extractShortSummary(row.name, row.args),
            args: row.args,
            result: row.result,
            ...pickStepTimes(row),
          });
        } else if (row.kind === "text") {
          flush();
          result.push({ kind: "text", id: row.id, text: row.text, streaming: true });
        } else if (row.kind === "note") {
          flush();
          result.push({ kind: "note", id: row.id, title: row.text, message: row.details?.join("\n") });
        }
      }
    } else {
      selfCorrection = { reason: seg.reason, attempts: seg.attempts };
      for (const row of seg.items) {
        if (row.kind === "tool") {
          pendingSteps.push({
            id: row.id,
            name: row.name,
            displayName: getToolDisplayName(row.name),
            status: row.status,
            shortSummary: extractShortSummary(row.name, row.args),
            args: row.args,
            result: row.result,
            isSelfCorrectionRetry: row.status === "success",
            ...pickStepTimes(row),
          });
        }
      }
    }
  }
  flush();
  attachGroupDurations(result);
  return result;
}
