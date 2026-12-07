import type { WorkspaceEvent } from "@server/protocol";
import type {
  AssistantMessageEntry,
  PendingCard,
  PendingDeliveryCard,
  PendingQuestionCard,
  ProcessFileChange,
  ProcessRunEntry,
  ProcessToolStep,
  TimelineEntry,
} from "./timeline-types";

export interface AggregationState {
  entries: TimelineEntry[];
  runsById: Map<string, ProcessRunEntry>;
  stepsByKey: Map<string, ProcessToolStep>;
  changesById: Map<string, ProcessFileChange>;
  assistantByMsgId: Map<string, AssistantMessageEntry>;
  questions: Map<string, PendingQuestionCard>;
  deliveries: Map<string, PendingDeliveryCard>;
  resolvedQ: Set<string>;
  resolvedD: Set<string>;
  pendingCard: PendingCard | null;
}

export function ensureRun(s: AggregationState, runId: string, at: string): ProcessRunEntry {
  const existing = s.runsById.get(runId);
  if (existing) return existing;
  const created: ProcessRunEntry = {
    kind: "process_run", id: `run:${runId}`, runId, at, status: "running",
    steps: [], fileChanges: [], validations: [], errors: [],
  };
  s.runsById.set(runId, created);
  s.entries.push(created);
  return created;
}

export function applyRunOrToolEvent(s: AggregationState, event: WorkspaceEvent): boolean {
  if (event.type === "run_started" && event.run_id) {
    const run = ensureRun(s, event.run_id, event.at);
    run.model = event.data.model;
    run.status = "running";
    return true;
  }
  if (event.type === "run_stopping" && event.run_id) {
    const run = ensureRun(s, event.run_id, event.at);
    if (run.status !== "finished") run.status = "stopping";
    return true;
  }
  if (event.type === "run_finished" && event.run_id) {
    const run = ensureRun(s, event.run_id, event.at);
    run.status = "finished";
    run.stopReason = event.data.stop_reason;
    run.durationMs = event.data.duration_ms;
    run.turns = event.data.turns;
    return true;
  }
  if (event.type === "tool" && event.run_id) {
    const run = ensureRun(s, event.run_id, event.at);
    const key = `${event.run_id}:${event.data.step_id}`;
    const step = s.stepsByKey.get(key);
    if (!step) {
      const created: ProcessToolStep = {
        stepId: event.data.step_id, tool: event.data.tool, title: event.data.title,
        status: event.data.status, detail: event.data.detail, durationMs: event.data.duration_ms,
        validations: [],
      };
      s.stepsByKey.set(key, created);
      run.steps.push(created);
    } else {
      step.title = event.data.title;
      step.status = event.data.status;
      if (event.data.detail !== undefined) step.detail = event.data.detail;
      if (event.data.duration_ms !== undefined) step.durationMs = event.data.duration_ms;
    }
    return true;
  }
  if (event.type === "file_changed" && event.run_id) {
    const run = ensureRun(s, event.run_id, event.at);
    const change: ProcessFileChange = {
      changeId: event.data.change_id, path: event.data.path,
      beforeHash: event.data.before_hash, afterHash: event.data.after_hash,
      actor: event.data.actor, stepId: event.data.step_id, validations: [],
    };
    s.changesById.set(change.changeId, change);
    const writer = change.stepId ? s.stepsByKey.get(`${event.run_id}:${change.stepId}`) : undefined;
    if (writer && !writer.detail) writer.detail = change.path;
    run.fileChanges.push(change);
    return true;
  }
  if (event.type === "validation") {
    const item = { scope: event.data.scope, check: event.data.check };
    const step = event.run_id && event.data.step_id ? s.stepsByKey.get(`${event.run_id}:${event.data.step_id}`) : undefined;
    if (step) { step.validations.push(item); return true; }
    const change = event.data.change_id ? s.changesById.get(event.data.change_id) : undefined;
    if (change) { change.validations.push(item); return true; }
    if (event.run_id) ensureRun(s, event.run_id, event.at).validations.push(item);
    return true;
  }
  return false;
}

export function applyMessageOrCardEvent(s: AggregationState, event: WorkspaceEvent) {
  if (event.type === "assistant_delta") {
    const msg = s.assistantByMsgId.get(event.data.message_id);
    if (msg) { msg.text += event.data.delta; return; }
    const created: AssistantMessageEntry = {
      kind: "assistant_message", id: `msg:${event.data.message_id}`, messageId: event.data.message_id,
      runId: event.run_id, at: event.at, text: event.data.delta, streaming: true, showHeader: true,
    };
    s.assistantByMsgId.set(event.data.message_id, created);
    s.entries.push(created);
    return;
  }
  if (event.type === "message") {
    const { id, role, text, skill_id, refs, question_id, delivery_id } = event.data;
    if (role === "user") {
      if ((question_id && s.resolvedQ.has(question_id)) || (delivery_id && s.resolvedD.has(delivery_id))) return;
      s.entries.push({ kind: "user_message", id: `msg:${id}`, at: event.at, text, skillId: skill_id, refs });
      return;
    }
    const existing = s.assistantByMsgId.get(id);
    if (existing) { existing.text = text; existing.streaming = false; existing.at = event.at; return; }
    const created: AssistantMessageEntry = {
      kind: "assistant_message", id: `msg:${id}`, messageId: id,
      runId: event.run_id, at: event.at, text, streaming: false, showHeader: true,
    };
    s.assistantByMsgId.set(id, created);
    s.entries.push(created);
    return;
  }
  if (event.type === "question") {
    const card: PendingQuestionCard = { kind: "question", id: event.data.id, at: event.at, prompt: event.data.prompt, options: event.data.options };
    s.questions.set(card.id, card); s.pendingCard = card; return;
  }
  if (event.type === "question_answered") {
    const card = s.questions.get(event.data.id);
    const optionLabel = card?.options.find(opt => opt.id === event.data.option_id)?.label ?? event.data.option_id;
    if (s.pendingCard?.kind === "question" && s.pendingCard.id === event.data.id) s.pendingCard = null;
    s.entries.push({ kind: "question_resolved", id: `q-res:${event.data.id}:${event.seq}`, questionId: event.data.id, at: event.at, prompt: card?.prompt ?? "已回答提问", optionLabel });
    return;
  }
  if (event.type === "delivery") {
    const { id, summary, files, storyboard } = event.data;
    const card: PendingDeliveryCard = { kind: "delivery", id, at: event.at, summary, files, ...(storyboard ? { storyboard } : {}) };
    s.deliveries.set(card.id, card); s.pendingCard = card; return;
  }
  if (event.type === "delivery_decided") {
    const card = s.deliveries.get(event.data.id);
    if (s.pendingCard?.kind === "delivery" && s.pendingCard.id === event.data.id) s.pendingCard = null;
    s.entries.push({
      kind: "delivery_resolved", id: `d-res:${event.data.id}:${event.seq}`, deliveryId: event.data.id, at: event.at,
      summary: card?.summary ?? "交稿审阅", files: card?.files ?? [], decision: event.data.decision,
      ...(event.data.decision === "adopted"
        ? { snapshotId: event.data.snapshot_id, nextStep: event.data.next_step }
        : { note: event.data.note }),
    });
    return;
  }
  if (event.type === "card_superseded") {
    if (s.pendingCard?.kind === event.data.kind && s.pendingCard.id === event.data.id) s.pendingCard = null;
    if (event.data.kind === "question") {
      const card = s.questions.get(event.data.id);
      s.entries.push({ kind: "question_resolved", id: `q-sup:${event.data.id}:${event.seq}`, questionId: event.data.id, at: event.at, prompt: card?.prompt ?? "历史提问", superseded: true });
    } else {
      const card = s.deliveries.get(event.data.id);
      s.entries.push({ kind: "delivery_resolved", id: `d-sup:${event.data.id}:${event.seq}`, deliveryId: event.data.id, at: event.at, summary: card?.summary ?? "历史交稿", files: card?.files ?? [], decision: "superseded" });
    }
    return;
  }
  if (event.type === "error") {
    if (event.run_id) {
      const run = ensureRun(s, event.run_id, event.at);
      run.errors.push({ code: event.data.code, message: event.data.message, stepId: event.data.step_id });
      if (event.data.step_id) {
        const step = s.stepsByKey.get(`${event.run_id}:${event.data.step_id}`);
        if (step) step.errorMessage = event.data.message;
      }
    } else {
      s.entries.push({ kind: "standalone_error", id: `err:${event.seq}`, at: event.at, code: event.data.code, message: event.data.message });
    }
  }
}
