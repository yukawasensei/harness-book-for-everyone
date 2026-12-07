import { randomUUID } from "node:crypto";
import { estimateTokens, type AgentSession } from "@earendil-works/pi-coding-agent";
import type { Usage } from "@earendil-works/pi-ai";
import { createWorkspaceSession, systemPrompt } from "../agent-v2/session.js";
import { hashText, ProjectWorkspace, WorkspaceProblem, type ChangeSource } from "../agent-v2/project.js";
import type { PendingEvent } from "../agent-v2/history.js";
import type { WorkspaceSkills } from "../agent-v2/skills.js";
import { sumUsage } from "../eval/usage.js";
import { fakeStream, type Turn } from "../testing/fake-model.js";
import { workspaceDemo } from "./demo.js";
import type {
  WorkspaceAccepted, WorkspaceEventData, WorkspaceSendMessageRequest, WorkspaceStopReason,
  RunRecordCompaction,
} from "./protocol.js";

const MAX_TURNS = 48;
const TIMEOUT_MS = 600_000;
const SMALL_WINDOW_TIMEOUT_MS = 1_200_000;
const DEMO_STEP_DELAY_MS = 600;
type Card = Extract<PendingEvent, { type: "question" | "delivery" }>;
type Intent =
  | { kind: "message"; input: WorkspaceSendMessageRequest }
  | { kind: "answer"; id: string; option_id: string; request_id: string }
  | { kind: "revision"; id: string; text: string; request_id: string };
export interface WorkspaceRunResult {
  reason: WorkspaceStopReason;
  turns: number;
  usage: Usage | undefined;
}
type Active = {
  controller: AbortController;
  done: Promise<WorkspaceRunResult>;
  timedOut?: boolean;
};
export type WorkspaceScript = (project: ProjectWorkspace, event: WorkspaceEventData["message"]) => Turn[];

export class WorkspaceRuns {
  private readonly active = new Map<string, Active>();
  private readonly sessions = new Map<string, AgentSession>();
  private readonly controls = new Map<string, { source?: (step: string) => ChangeSource; card?: Card }>();

  constructor(private options: {
    root: string; skills: WorkspaceSkills; modelLabel: string; demo?: boolean; script?: WorkspaceScript;
    reserve?: (projectId: string) => (result?: { usage?: Usage }) => void;
    selected?: { provider: string; id: string };
    timeoutMs?: number;
    maxTokens?: number;
  }) {}

  idle(project: ProjectWorkspace) {
    if (this.active.has(project.meta.id) || project.activeRun)
      throw new WorkspaceProblem(409, { code: "run_busy", error: "项目正在运行，请等待或停止" });
  }

  send(project: ProjectWorkspace, input: WorkspaceSendMessageRequest) {
    return this.start(project, { kind: "message", input });
  }

  answer(project: ProjectWorkspace, id: string, option_id: string, request_id: string) {
    return this.start(project, { kind: "answer", id, option_id, request_id });
  }

  revise(project: ProjectWorkspace, id: string, text: string, request_id: string) {
    return this.start(project, { kind: "revision", id, text, request_id });
  }

  wait(project: ProjectWorkspace) { return this.active.get(project.meta.id)?.done; }

  disposeProject(id: string) {
    this.sessions.get(id)?.dispose();
    this.sessions.delete(id);
    this.controls.delete(id);
  }

  private prepare(project: ProjectWorkspace, intent: Intent, accepted: WorkspaceAccepted) {
    const { run_id, message_id: id } = accepted;
    const message: WorkspaceEventData["message"] = { id, text: "", role: "user" };
    const resolved: PendingEvent[] = [];
    let adoptionContext = "";
    let context = "";
    if (intent.kind === "message") {
      const { text, skill_id, refs } = intent.input;
      if (skill_id && !this.options.skills.get(skill_id)) throw new WorkspaceProblem(400, { code: "invalid_request", error: "技能不存在" });
      message.text = text; message.skill_id = skill_id;
      if (refs) {
        message.refs = [...new Set(refs.map(path => {
          if (project.content(path) === undefined) throw new WorkspaceProblem(404, { code: "not_found", error: "引用文件不存在" });
          return project.workspace.normalize(path);
        }))];
        if (message.refs.length) context += "\n\n工作区引用路径：" + JSON.stringify(message.refs);
      }
      if (skill_id) context += `\n\n请按 skills/${skill_id}/SKILL.md 中的指引完成本次任务。`;
      const events = project.history.events;
      for (let i = events.length - 1; i >= 0; i--) {
        const event = events[i];
        if (event.type === "message" && event.data.role === "user") break;
        if (event.type === "delivery_decided" && event.data.decision === "adopted") {
          if (event.data.next_step) adoptionContext = `（用户已采用上一次交稿，建议的下一步是：${event.data.next_step}）\n\n`;
          break;
        }
      }
    } else {
      const card = project.card;
      if (!card || card.data.id !== intent.id) throw new WorkspaceProblem(409, { code: "card_closed", error: "卡片已处理或已替换" });
      if (intent.kind === "answer" && card.type === "question") {
        const option = card.data.options.find(item => item.id === intent.option_id);
        if (!option) throw new WorkspaceProblem(400, { code: "invalid_request", error: "选项不存在" });
        message.text = option.label; message.question_id = card.data.id;
        context = `\n\n回答的问题：${card.data.prompt}`;
        resolved.push({ type: "question_answered", run_id: card.run_id,
          data: { id: card.data.id, option_id: option.id, message_id: id, next_run_id: run_id } });
      } else if (intent.kind === "revision" && card.type === "delivery") {
        message.text = intent.text; message.delivery_id = card.data.id;
        context = "\n\n请按意见修改该交稿并再次交稿。原交稿的文件版本：" + JSON.stringify(card.data.files);
        resolved.push({ type: "delivery_decided", run_id: card.run_id,
          data: { id: card.data.id, decision: "changes_requested", note: project.history.clean(intent.text), next_run_id: run_id } });
      } else throw new WorkspaceProblem(409, { code: "card_closed", error: "卡片类型与请求不符" });
    }
    const prompt = adoptionContext + message.text + context;
    message.text = project.history.clean(message.text);
    return { message, prompt, resolved };
  }

  private start(project: ProjectWorkspace, intent: Intent): WorkspaceAccepted {
    const requestId = intent.kind === "message" ? intent.input.request_id : intent.request_id;
    const fingerprint = hashText(JSON.stringify(intent));
    const prior = project.history.requests.get(requestId);
    if (prior) {
      if (prior.fingerprint !== fingerprint) throw new WorkspaceProblem(409, { code: "request_id_conflict", error: "请求 ID 已用于其他操作" });
      return prior.result;
    }
    this.idle(project);
    const accepted = { run_id: randomUUID(), message_id: randomUUID() };
    const { run_id } = accepted;
    const { message, prompt, resolved } = this.prepare(project, intent, accepted);
    const before = project.capture();
    const release = this.options.reserve?.(project.meta.id);
    try {
      project.history.record([...resolved, { type: "message", run_id, data: message },
        { type: "run_started", run_id, data: { message_id: message.id, model: this.options.modelLabel } }],
      { request: { id: requestId, fingerprint, result: accepted }, revision: { id: run_id, side: "before", files: before } });
    } catch (error) { release?.(); throw error; }

    const controller = new AbortController();
    const active = { controller } as Active;
    active.done = Promise.resolve().then(() => this.execute(project, run_id, prompt, message, active))
      .then(result => { release?.(result); return result; }, error => { release?.(); throw error; })
      .finally(() => { this.active.delete(project.meta.id); });
    // HTTP returns as soon as the run is accepted. Execution errors are recorded by execute().
    void active.done.catch(() => {});
    this.active.set(project.meta.id, active);
    return accepted;
  }

  abort(project: ProjectWorkspace, id: string) {
    const active = this.active.get(project.meta.id);
    const status = project.activeRun;
    if (!active || status?.id !== id) throw new WorkspaceProblem(409, { code: "run_not_active", error: "运行已结束或已替换" });
    if (!active.controller.signal.aborted) {
      project.history.publish({ type: "run_stopping", run_id: id, data: {} });
      active.controller.abort();
    }
    return { run_id: id, status: "stopping" as const };
  }

  private async session(project: ProjectWorkspace) {
    const id = project.meta.id;
    const control = this.controls.get(id) ?? {};
    this.controls.set(id, control);
    let session = this.sessions.get(id);
    if (!session) {
      session = await createWorkspaceSession({
        ...this.options, project, offline: Boolean(this.options.demo || this.options.script),
        turn: {
          source(step) {
            if (!control.source || control.card) throw new Error("当前轮已结束，工具未执行");
            return control.source(step);
          },
          question(data) { control.card = { type: "question", run_id: control.source!("").run_id, data }; },
          deliver(data) { control.card = { type: "delivery", run_id: control.source!("").run_id, data }; },
        },
      });
      this.sessions.set(id, session);
    }
    return { session, control };
  }

  private async execute(project: ProjectWorkspace, run_id: string, prompt: string, message: WorkspaceEventData["message"], active: Active): Promise<WorkspaceRunResult> {
    const started = Date.now();
    const { signal } = active.controller;
    const usages: Usage[] = [], errors: string[] = [];
    const compactions: RunRecordCompaction[] = [];
    const traceFile = `runs/${run_id}.jsonl`;
    const clean = (text: string) => project.history.clean(text);
    const trace = (type: string, data: object) => project.workspace.appendSystem(traceFile, JSON.stringify({
      at: new Date().toISOString(), type, ...data,
    }) + "\n");
    const publish = (event: PendingEvent) => project.history.publish(event);
    const outcome: { reason: WorkspaceStopReason } = { reason: "stop" };
    let turns = 0, assistantId = randomUUID();
    let card: Card | undefined, cleanup: (() => void) | undefined;
    const onTimeout = () => { active.timedOut = true; active.controller.abort(); };
    let timeoutMs = this.options.timeoutMs ?? TIMEOUT_MS;
    let timer = setTimeout(onTimeout, timeoutMs);
    try {
      if (signal.aborted) throw new Error("运行已停止");
      const { session, control } = await this.session(project);
      if (this.options.timeoutMs === undefined && session.model && session.model.contextWindow <= 32_768) {
        timeoutMs = SMALL_WINDOW_TIMEOUT_MS;
        clearTimeout(timer);
        timer = setTimeout(onTimeout, timeoutMs - (Date.now() - started));
      }
      const initialContext = session.messages.length;
      trace("run_start", { run_id, model: this.options.demo || this.options.script ? "offline-script" : `${session.model?.provider}/${session.model?.id}`,
        prompt: clean(prompt), system_prompt: systemPrompt, tools: session.getActiveToolNames(),
        context_notes: { messages_before: initialContext, compaction: "pi-sdk", thinking: "off",
          context_window: session.model?.contextWindow, output_limit: session.model?.maxTokens, max_turns: MAX_TURNS, timeout_ms: timeoutMs } });
      if (signal.aborted) throw new Error("运行已停止");
      const demo = this.options.demo && !this.options.script;
      const script = this.options.script ?? (demo ? workspaceDemo : undefined);
      const priorStream = session.agent.streamFunction;
      const stream = script
        ? fakeStream(session.model!, script(project, message), { delayMs: demo ? DEMO_STEP_DELAY_MS : undefined }).fn
        : priorStream;
      const maxTokens = this.options.maxTokens;
      session.agent.streamFunction = (model, context, options) => stream(model, context, {
        ...options, ...(maxTokens === undefined ? {} : { maxTokens: Math.min(maxTokens, model.maxTokens) }),
      });
      control.card = undefined;
      control.source = step_id => {
        if (signal.aborted) throw new Error("运行已停止，工具未执行");
        return { run_id, actor: "agent", step_id: step_id || undefined };
      };
      const stepStarts = new Map<string, number>();
      const title = (tool: string) => session.getToolDefinition(tool)?.label ?? tool;
      const unsubscribe = session.subscribe(event => {
        if (event.type === "message_update" && event.assistantMessageEvent.type === "text_delta") {
          const delta = clean(event.assistantMessageEvent.delta);
          if (delta) publish({ type: "assistant_delta", run_id, data: { message_id: assistantId, delta } });
        } else if (event.type === "message_end" && event.message.role === "assistant") {
          turns++;
          const { stopReason, errorMessage, usage, content } = event.message;
          if (usage?.totalTokens) usages.push(usage);
          if (stopReason === "length" || stopReason === "error" || stopReason === "aborted") outcome.reason = stopReason;
          if (errorMessage && !signal.aborted) errors.push(clean(errorMessage));
          const text = clean(content.flatMap(item => item.type === "text" ? [item.text] : []).join(""));
          if (text) publish({ type: "message", run_id, data: { id: assistantId, role: "assistant", text } });
          assistantId = randomUUID();
          trace("assistant", { turn: turns, stop_reason: stopReason, usage, text });
        } else if (event.type === "tool_execution_start") {
          stepStarts.set(event.toolCallId, Date.now());
          publish({ type: "tool", run_id, data: { step_id: event.toolCallId, tool: event.toolName, title: title(event.toolName), status: "running" } });
        } else if (event.type === "tool_execution_end") {
          const status = signal.aborted ? "cancelled" : event.isError ? "failed" : "succeeded";
          const duration_ms = Date.now() - (stepStarts.get(event.toolCallId) ?? Date.now());
          const toolText = (event.result as { content?: Array<{ type: string; text?: string }> })?.content
            ?.flatMap(part => part.type === "text" && part.text ? [part.text] : []).join("\n");
          const detail = toolText ? clean(toolText).slice(0, 1200) : undefined;
          if (event.isError && detail) errors.push(`${event.toolName}: ${detail}`);
          publish({ type: "tool", run_id, data: { step_id: event.toolCallId, tool: event.toolName,
            title: title(event.toolName), status, duration_ms, ...(event.isError ? { detail } : {}) } });
          trace("tool", { turn: turns, name: event.toolName, step_id: event.toolCallId, status, duration_ms,
            ...(event.isError ? { detail } : {}) });
        } else if (event.type === "compaction_end" && event.result) {
          const data = { turn: turns, tokens_before: event.result.tokensBefore,
            tokens_after: session.sessionManager.buildSessionProjection().messages.reduce((total, item) => total + estimateTokens(item), 0) };
          compactions.push(data);
          if (event.result.usage?.totalTokens) usages.push(event.result.usage);
          trace("compaction", data);
        } else if (event.type === "compaction_end" && event.errorMessage) {
          errors.push(clean(event.errorMessage));
          trace("compaction_error", { turn: turns, error: clean(event.errorMessage) });
        }
      });
      const prior = session.agent.finishTurn;
      session.agent.finishTurn = ({ toolResults }) => {
        if (control.card) return { action: "end" };
        if (turns >= MAX_TURNS && toolResults.length) {
          outcome.reason = "max_turns"; return { action: "end" };
        }
      };
      const abort = () => { void session.abort().catch(error => errors.push(clean(String(error)))); };
      signal.addEventListener("abort", abort, { once: true });
      cleanup = () => {
        card = control.card;
        control.source = undefined; control.card = undefined;
        session.agent.streamFunction = priorStream;
        session.agent.finishTurn = prior;
        signal.removeEventListener("abort", abort);
        unsubscribe();
      };
      await session.prompt(prompt);
    } catch (error) {
      if (!signal.aborted) { outcome.reason = "error"; errors.push(clean(String(error))); }
    } finally {
      clearTimeout(timer);
      cleanup?.();
    }
    if (active.timedOut) {
      outcome.reason = "error";
      errors.push("运行达到时间上限");
    } else if (signal.aborted) outcome.reason = "aborted";
    else if (card) outcome.reason = card.type === "question" ? "waiting_for_user" : "awaiting_review";

    const { reason } = outcome;
    const events: PendingEvent[] = [];
    if (reason === "error" || reason === "length") events.push({ type: "error", run_id,
      data: { code: reason, message: errors.at(-1) ?? (reason === "length" ? "模型输出达到长度上限" : "运行出错") } });
    if (card && (reason === "awaiting_review" || reason === "waiting_for_user")) {
      const previous = project.card;
      if (previous) events.push({ type: "card_superseded", run_id: previous.run_id, data: { kind: previous.type, id: previous.data.id } });
      if (card.type === "question") {
        card.data.prompt = clean(card.data.prompt);
        card.data.options = card.data.options.map(option => ({ ...option, label: clean(option.label),
          ...(option.description ? { description: clean(option.description) } : {}) }));
      } else {
        card.data.summary = clean(card.data.summary);
        if (card.data.next_step) card.data.next_step = clean(card.data.next_step);
      }
      events.push(card);
    }
    const duration_ms = Date.now() - started, usage = sumUsage(usages);
    trace("run_end", { run_id, stop_reason: reason, duration_ms, turns, errors, usage, compactions });
    events.push({ type: "run_finished", run_id, data: { stop_reason: reason, duration_ms, turns } });
    project.history.record(events, { revision: { id: run_id, side: "after", files: project.capture() } });
    return { reason, turns, usage };
  }

  async close() {
    for (const active of this.active.values()) active.controller.abort();
    await Promise.allSettled([...this.active.values()].map(active => active.done));
    for (const session of this.sessions.values()) session.dispose();
    this.sessions.clear();
    this.controls.clear();
  }
}
