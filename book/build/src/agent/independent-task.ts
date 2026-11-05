import type { AgentSession } from "@earendil-works/pi-coding-agent";
import { DiagnosisTask, DIAGNOSIS_PROMPT } from "./diagnosis.js";
import { BriefDraftTask, BRIEF_DRAFT_PROMPT } from "./brief-draft.js";
import type { StageSessionOptions } from "./session.js";

interface Outcome { model: string; duration_ms: number; stop_reason: string; errors: string[] }
interface IndependentTask {
  purpose: "diagnosis" | "brief_draft"; target_version?: number;
  prompt: string; systemPrompt: string; contextNotes: string;
  successReason: string; emptyReason: string;
  tools: DiagnosisTask["tools"] | BriefDraftTask["tools"];
  submitted: () => boolean; finish: (outcome: Outcome) => void;
}
const tasks = new WeakMap<AgentSession, IndependentTask>();
export const sessionTask = (session: AgentSession) => tasks.get(session);
export const setSessionTask = (session: AgentSession, task: IndependentTask) => tasks.set(session, task);

/** 共用会话、审计、轮数与中断；独立任务只提供自身输入、工具和结果落点。 */
export function independentTask(options: StageSessionOptions): IndependentTask | null {
  const { store, projectId: id, stage } = options;
  if (options.briefDraftIdea !== undefined) {
    const task = new BriefDraftTask(store, id, options.briefDraftIdea);
    return { purpose: "brief_draft", prompt: task.prompt, systemPrompt: BRIEF_DRAFT_PROMPT,
      contextNotes: "独立简报起草；点子与含来源的当前简报固定输入；只暴露 suggest_brief；来源由程序指定，保护 user/accepted；问题绑定新简报版本；不改四工序",
      successReason: "brief_suggested", emptyReason: "no_brief_suggestion", tools: () => task.tools(),
      submitted: () => task.record !== null, finish: () => {},
    };
  }
  if (options.diagnosisVersion === undefined) return null;
  const task = new DiagnosisTask(store, id, stage, options.diagnosisVersion);
  return { purpose: "diagnosis", target_version: task.version, prompt: task.prompt, systemPrompt: DIAGNOSIS_PROMPT,
    contextNotes: "独立只读诊断；当前已确认简报固定注入；历史上游按被评版本来源读取；read_scope 由 Harness 记录；不改审阅与评分",
    successReason: "diagnosis_submitted", emptyReason: "no_diagnosis", tools: () => task.tools(),
    submitted: () => task.submission !== null,
    finish: outcome => store.saveDiagnosis(id, stage, task.version, { ...outcome, read_scope: task.read_scope,
      diagnosis: outcome.stop_reason === "diagnosis_submitted" && task.submission ? { ...task.submission, read_scope: task.read_scope } : null }),
  };
}
