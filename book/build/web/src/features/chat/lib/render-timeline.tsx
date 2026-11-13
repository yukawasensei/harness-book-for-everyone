import type { ReactElement } from "react";
import type { TranscriptItem } from "../../../../../src/server/protocol.js";
import type { TimelineRow } from "./append-event.js";
import { groupLiveRows, groupTranscriptItems } from "./group-tool-steps.js";
import { AssistantText } from "../components/AssistantText";
import { ToolStepGroup } from "../components/ToolStepGroup";
import { SystemNotice } from "../components/SystemNotice";

export function renderRunTranscript(
  runId: string,
  transcript: TranscriptItem[],
  durationMs?: number,
): ReactElement[] {
  const segments = groupTranscriptItems(runId, transcript, { durationMs });
  return segments.map(seg => {
    if (seg.kind === "text") {
      return <AssistantText key={seg.id} text={seg.text} />;
    }
    return <ToolStepGroup key={seg.id} group={seg.group} />;
  });
}

export function renderLiveRows(liveRows: TimelineRow[]): Array<ReactElement | null> {
  const segments = groupLiveRows(liveRows);
  return segments.map(seg => {
    if (seg.kind === "text") {
      return <AssistantText key={seg.id} text={seg.text} streaming={seg.streaming} />;
    }
    if (seg.kind === "note") {
      return <SystemNotice key={seg.id} type="info" title={seg.title} message={seg.message} />;
    }
    return <ToolStepGroup key={seg.id} group={seg.group} defaultOpen={seg.group.status === "running"} />;
  });
}
