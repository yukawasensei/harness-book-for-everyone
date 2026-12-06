import type { WorkspaceEvent, WorkspaceProject } from "@server/protocol";
import {
  applyMessageOrCardEvent,
  applyRunOrToolEvent,
  type AggregationState,
} from "./timeline-reducers";
import type { AggregatedTimeline, TimelineEntry } from "./timeline-types";

export type {
  AggregatedTimeline,
  AssistantMessageEntry,
  DeliveryResolvedEntry,
  PendingCard,
  PendingDeliveryCard,
  PendingQuestionCard,
  ProcessErrorItem,
  ProcessFileChange,
  ProcessRunEntry,
  ProcessToolStep,
  ProcessValidationItem,
  QuestionResolvedEntry,
  StandaloneErrorEntry,
  TimelineEntry,
  UserMessageEntry,
} from "./timeline-types";

/** 将协议事件流聚合为时间线条目与停靠输入区的待处理卡片。 */
export function aggregateTimeline(
  events: readonly WorkspaceEvent[],
  activeRun?: WorkspaceProject["active_run"],
): AggregatedTimeline {
  const ordered = [...events].sort((a, b) => a.seq - b.seq);
  const s: AggregationState = {
    entries: [],
    runsById: new Map(),
    stepsByKey: new Map(),
    changesById: new Map(),
    assistantByMsgId: new Map(),
    questions: new Map(),
    deliveries: new Map(),
    resolvedQ: new Set(),
    resolvedD: new Set(),
    pendingCard: null,
  };
  for (const event of ordered) {
    if (event.type === "question_answered") s.resolvedQ.add(event.data.id);
    else if (event.type === "delivery_decided") s.resolvedD.add(event.data.id);
  }
  for (const event of ordered) {
    if (!applyRunOrToolEvent(s, event)) applyMessageOrCardEvent(s, event);
  }
  if (activeRun) {
    const run = s.runsById.get(activeRun.id);
    if (run && run.status !== "finished") run.status = activeRun.status;
  }
  let prevKind: TimelineEntry["kind"] | null = null;
  for (const entry of s.entries) {
    if (entry.kind === "assistant_message") entry.showHeader = prevKind !== "assistant_message";
    prevKind = entry.kind;
  }
  return { entries: s.entries, pendingCard: s.pendingCard };
}

export function hasPendingCard(events: readonly WorkspaceEvent[]): boolean {
  return aggregateTimeline(events).pendingCard !== null;
}
