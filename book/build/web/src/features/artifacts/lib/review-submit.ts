import type { Stage } from "../../../../../src/contracts/index.js";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { api } from "@/lib/api";
import { buildDiagnosisReworkBody } from "./diagnosis-display.js";
import { reviewDisableReasons } from "./review-copy.js";

/** 提交修改意见并立即启动新一版生成（弹窗「按意见修改」一键开跑）。 */
export async function submitRequestChangesAndRevise(
  note: string,
  onReview: (operation: "request-changes", note: string) => Promise<boolean>,
  onRevise: () => void,
): Promise<boolean> {
  if (!note.trim()) return false;
  if (!(await onReview("request-changes", note))) return false;
  onRevise();
  return true;
}

export type SubmitRevisionInput = {
  projectId: string;
  project: ProjectDetail;
  stage: Stage;
  version: number;
  text: string;
  threadId?: string;
  loaded: boolean;
  busy?: boolean;
  runReason?: string | null;
  diagnosis?: { diagnosisId: string; issueIds: string[] };
};
export type RevisionStarted = { status: "started" };
export type RevisionSubmission = RevisionStarted | {
  status: "needs-staging";
  /** Bind this to ReworkDialog; the original target is captured, never the newly selected draft. */
  continueWith: (choice: "resume" | "restart") => Promise<RevisionStarted>;
  cancel: () => void;
};
const revisionSubmissions = new Map<string, Promise<RevisionSubmission>>();

/** Explicit version review -> run(revise_from), shared by the composer and diagnosis context. Errors propagate to the caller. */
export async function submitRevision(input: SubmitRevisionInput): Promise<RevisionSubmission> {
  const { projectId, project, stage, version, text, diagnosis } = input;
  const key = JSON.stringify([projectId, stage, version]);
  const pending = revisionSubmissions.get(key);
  if (pending) return pending;
  const state = project.stages[stage];
  if (project.id !== projectId || !state.versions.includes(version)) throw new Error("所选版本不存在。");
  if (input.busy || project.running) throw new Error(reviewDisableReasons.busy);
  if (!input.loaded) throw new Error("请等版本内容加载完成后再修改。");
  if (state.reviews?.[version]?.status === "discarded") throw new Error(reviewDisableReasons.discarded);
  const runReason = input.runReason ?? project.run_blocked_reasons[stage];
  if (runReason) throw new Error(runReason);
  if (text.length > 8000) throw new Error("审阅意见需为最多 8000 字文本。");
  if (!text.trim() && !diagnosis?.issueIds.length) throw new Error(reviewDisableReasons.emptyNote);
  if (diagnosis && (!diagnosis.diagnosisId || !diagnosis.issueIds.length)) throw new Error("请先选择诊断问题。");
  const path = `/api/projects/${encodeURIComponent(projectId)}/stages/${stage}`;
  const thread = input.threadId ? { thread_id: input.threadId } : {};
  const release = () => { if (revisionSubmissions.get(key) === submission) revisionSubmissions.delete(key); };
  let runPromise: Promise<RevisionStarted> | undefined;
  let cancelled = false;
  const run = (staging?: "resume" | "restart"): Promise<RevisionStarted> => {
    if (cancelled) return Promise.reject(new Error("已取消改稿运行。"));
    // One chosen action owns the run, including while the server response is pending.
    runPromise ??= api(`${path}/run`, {
      ...thread, instructions: "", revise_from: version, confirmed: true, ...(staging ? { staging } : {}),
    }).then(() => ({ status: "started" as const })).finally(release);
    return runPromise;
  };
  const submission = (async (): Promise<RevisionSubmission> => {
    await api(`${path}/request-changes`, {
      ...thread, version,
      ...(diagnosis ? buildDiagnosisReworkBody({ ...diagnosis, note: text }) : { note: text }),
    });
    if (project.staging?.[stage]) return {
      status: "needs-staging",
      continueWith: run,
      cancel: () => { if (!runPromise) { cancelled = true; release(); } },
    };
    return run();
  })().catch(error => { release(); throw error; });
  revisionSubmissions.set(key, submission);
  return submission;
}
