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
} from "./tool-step-models.js";

export function groupTranscriptItems(
  runId: string,
  transcript: TranscriptItem[] | TranscriptLike[],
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
          });
        }
      }
    }
  }
  flush();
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
          });
        }
      }
    }
  }
  flush();
  return result;
}
