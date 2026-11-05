import { validateRun, type RunOptions } from "./run-start.js";
import { projectDetail } from "./run-detail.js";
import { routeMessage, stageNames, startFailureKind, pendingVersion } from "./run-routing.js";
import { completeRun } from "./run-completion.js";
import { DEFAULT_THREAD_ID } from "../project/threads.js";
import { randomUUID } from "node:crypto";
import type { AgentSession } from "@earendil-works/pi-coding-agent";
import { STAGES, type Stage } from "../contracts/index.js";
import type { ProjectStore } from "../project/store.js";
import { createStageSession, type StageSessionOptions } from "../agent/session.js";
import { runStage } from "../agent/run.js";
import { scrubSecrets } from "../agent/model.js";
import type { ProjectEvents } from "./events.js";
import { HttpError } from "./http.js";
import type { MessageResponse, NoticeKind, ProjectDetail, RunInfo, RunResult, RunOutcome } from "./protocol.js";
import { ProjectTimeline } from "./timeline.js";

type ReleaseRun = (result?: RunOutcome) => void;
export type SessionFactory = (options: StageSessionOptions) => Promise<AgentSession>;
interface ActiveRun {
  info: RunInfo;
  controller: AbortController;
  done: Promise<void>;
  finish: () => void;
  beforeVersion: number;
}

/** 锁只覆盖这个服务进程。CLI 与第二个服务进程不共享此锁。 */
export class StageRuns {
  private active = new Map<string, ActiveRun>();
  private last = new Map<string, RunResult>();
  private closing = false;

  constructor(
    private root: string, private store: ProjectStore, private events: ProjectEvents,
    private sessionFactory: SessionFactory = createStageSession,
    private reserve?: (id: string, stage: Stage) => ReleaseRun,
    readonly timeline: ProjectTimeline = new ProjectTimeline(store, events, data => data),
  ) { this.store.recoverInterruptedRuns(); this.timeline.recover(); }

  detail(id: string): ProjectDetail {
    return projectDetail(this.store, id, this.active.get(id)?.info ?? null, this.last.get(id) ?? null);
  }
  notify(id: string, threadId?: string) { this.events.publish(id, { type: "project_state", project: this.detail(id), ...(threadId ? { thread_id: threadId } : {}) }); }
  private notifyOtherThreads(id: string, origin: string, text: string, noticeKind: NoticeKind) {
    for (const thread of this.store.threads.list(id)) if (thread.id !== origin) {
      this.timeline.add(id, { kind: "assistant_note", notice_kind: noticeKind, text }, thread.id);
    }
  }
  assertIdle(id: string) {
    const active = this.active.get(id);
    if (active) throw new HttpError(409, `正在写${stageNames[active.info.stage]}，请等它完成或点中断`);
  }
  message(id: string, text: string, threadId = DEFAULT_THREAD_ID): Promise<MessageResponse> {
    return routeMessage(this, this.store, this.active.has(id), id, text, threadId);
  }

  async autoAdvance(id: string, adoptedStage: Stage, threadId = DEFAULT_THREAD_ID) {
    if (this.active.has(id) || this.closing) return;
    const project = this.store.load(id);
    // 有任何待审稿时仍需人先签字；一次采用最多启动一道。
    if (Object.values(project.stages).some(state => pendingVersion(state) !== undefined)) return;
    const stage = STAGES[STAGES.indexOf(adoptedStage) + 1];
    // 历史换版后的 stale 下游必须显式返工，不跳过下一道去扫描别处。
    if (!stage || project.stages[stage].status !== "ready" || project.stages[stage].adopted_version !== null) return;
    try {
      await this.start(id, stage, "", undefined, { autoAfter: adoptedStage, threadId });
    } catch (error) {
      const reason = error instanceof HttpError ? error.message : "启动失败，请检查服务端运行记录";
      this.timeline.add(id, { kind: "assistant_note", notice_kind: startFailureKind(error), text: `自动推进已停下：${reason}` }, threadId);
      this.store.auditAction(id, "auto_stopped", { stage, reason });
    }
  }

  async start(id: string, stage: Stage, instructions: string, reviseFrom?: number, options: RunOptions = {}): Promise<RunInfo> {
    if (this.closing) throw new HttpError(503, "服务正在关闭");
    this.assertIdle(id);
    const threadId = options.threadId ?? DEFAULT_THREAD_ID;
    validateRun(this.store, id, stage, reviseFrom, options);
    this.timeline.prepare(id);
    const release = this.reserve?.(id, stage);
    let finish!: () => void;
    const run: ActiveRun = {
      info: { id: randomUUID(), thread_id: threadId, stage, started_at: new Date().toISOString(), abort_requested: false, ...(options.briefDraftIdea !== undefined ? { purpose: "brief_draft" as const } : options.diagnosisVersion === undefined ? {} : { purpose: "diagnosis" as const, target_version: options.diagnosisVersion }) },
      controller: new AbortController(), done: new Promise<void>(resolve => { finish = resolve; }), finish: () => finish(),
      beforeVersion: this.store.load(id).stages[stage].versions.at(-1) ?? 0,
    };
    // 在第一次 await 之前占位，创建会话期间也拒绝重复运行与采用。
    try {
      this.store.saveRunLock(id, run.info);
      this.active.set(id, run);
      if (options.autoAfter) {
        this.timeline.add(id, { kind: "assistant_note", notice_kind: "info", text: `${stageNames[options.autoAfter]}已采用，开始写${stageNames[stage]}` }, threadId);
        this.store.auditAction(id, "auto_started", { stage, run_id: run.info.id, after: options.autoAfter });
      }
      this.timeline.add(id, { kind: "run", run_id: run.info.id, stage, status: "running", ...(run.info.purpose ? { purpose: run.info.purpose, target_version: run.info.target_version } : {}), ...(reviseFrom === undefined ? {} : { revise_from: reviseFrom }) }, threadId);
    } catch (error) {
      const locked = this.active.delete(id);
      try { release?.(); if (locked) this.store.finishRunLock(id); }
      finally { run.finish(); }
      throw error;
    }
    let session: AgentSession;
    try {
      session = await this.sessionFactory({ root: this.root, store: this.store, projectId: id, stage, reviseFrom, staging: options.staging, diagnosisVersion: options.diagnosisVersion, briefDraftIdea: options.briefDraftIdea });
      session.sessionManager.appendCustomEntry("web_run", { run_id: run.info.id, stage, thread_id: threadId, purpose: run.info.purpose, target_version: run.info.target_version });
    }
    catch (error) {
      this.active.delete(id);
      try { release?.(); this.store.finishRunLock(id); }
      finally { run.finish(); }
      const errors = [error instanceof Error && !("code" in error) ? scrubSecrets(error.message) : "会话初始化失败"];
      if (options.diagnosisVersion !== undefined) this.store.saveDiagnosis(id, stage, options.diagnosisVersion, {
        model: null, read_scope: [], duration_ms: Date.now() - Date.parse(run.info.started_at), stop_reason: "runtime_error", errors, diagnosis: null,
      });
      this.last.set(id, { ...run.info, stop_reason: "runtime_error", errors: ["会话初始化失败"] });
      this.timeline.updateRun(id, run.info.id, { status: "failed", stop_reason: "runtime_error" }, threadId);
      this.timeline.add(id, { kind: "assistant_note", notice_kind: "error", text: `${stageNames[stage]}运行失败，已停下：会话初始化失败，请检查模型配置或服务端记录。` }, threadId);
      this.notifyOtherThreads(id, threadId, `${stageNames[stage]}在另一会话的运行失败：会话初始化失败`, "error");
      this.notify(id, threadId);
      if (error instanceof Error && !("code" in error)) throw new HttpError(422, scrubSecrets(error.message));
      throw error;
    }
    const unsubscribe = session.subscribe(event => {
      const context = { stage, run_id: run.info.id, thread_id: threadId };
      switch (event.type) {
        case "agent_start": case "agent_end":
          this.events.publish(id, { type: event.type, ...context });
          break;
        case "message_update":
          if (event.assistantMessageEvent.type === "text_delta") {
            const { type, delta, contentIndex } = event.assistantMessageEvent;
            this.events.publish(id, { type: event.type, assistantMessageEvent: { type, delta, contentIndex }, ...context });
          }
          break;
        case "tool_execution_start":
          this.events.publish(id, { type: event.type, toolCallId: event.toolCallId, toolName: event.toolName, args: event.args, ...context });
          break;
        case "tool_execution_update":
          this.events.publish(id, { type: event.type, toolCallId: event.toolCallId, toolName: event.toolName, partialResult: event.partialResult, ...context });
          break;
        case "tool_execution_end":
          this.events.publish(id, { type: event.type, toolCallId: event.toolCallId, toolName: event.toolName, result: event.result, isError: event.isError, ...context });
          if (["write_draft", "finalize_draft", "suggest_brief"].includes(event.toolName) && !event.isError) this.notify(id, threadId);
          break;
      }
    });
    this.events.publish(id, { type: "run_started", run: run.info, thread_id: threadId });
    if (options.staging === "resume") {
      const saved = this.store.assertStagingCurrent(id, stage, reviseFrom);
      const ids = saved.snapshot.scenes?.map(scene => scene.scene_id) ?? [];
      this.events.publish(id, { type: "staging_restored", stage, run_id: run.info.id, ids, unit: "场", thread_id: threadId });
    }
    this.notify(id, threadId);
    void this.execute(id, session, run, instructions, unsubscribe, reviseFrom, options, release).catch(() => {
      console.error("运行收尾写入失败，请检查服务器存储与会话记录");
    });
    return run.info;
  }

  private async execute(id: string, session: AgentSession, run: ActiveRun, instructions: string, unsubscribe: () => void, reviseFrom?: number, options: RunOptions = {}, release?: ReleaseRun) {
    const threadId = run.info.thread_id ?? DEFAULT_THREAD_ID;
    let result: RunOutcome;
    try { result = await runStage(session, this.store, id, run.info.stage, instructions, run.controller.signal, reviseFrom, options); }
    catch { result = { stop_reason: "runtime_error", errors: ["运行异常，请检查本地会话记录"] }; }
    finally { unsubscribe(); session.dispose(); }
    try {
      release?.(result);
      const summary: RunResult = { ...run.info, ...result };
      this.last.set(id, summary);
      this.store.finishRunLock(id);
      this.active.delete(id);
      completeRun(this.store, this.timeline, this.events, id, summary, run.beforeVersion, reviseFrom,
        (text, kind) => this.notifyOtherThreads(id, threadId, text, kind));
      this.notify(id, threadId);
    } finally { this.active.delete(id); run.finish(); }
  }

  abort(id: string): RunInfo {
    const run = this.active.get(id);
    if (!run) throw new HttpError(409, "项目没有运行中的阶段");
    run.info.abort_requested = true;
    run.controller.abort();
    this.notify(id, run.info.thread_id);
    return run.info;
  }

  async close() {
    this.closing = true;
    const runs = [...this.active.values()];
    for (const run of runs) { run.info.abort_requested = true; run.controller.abort(); }
    await Promise.all(runs.map(run => run.done));
  }
}
