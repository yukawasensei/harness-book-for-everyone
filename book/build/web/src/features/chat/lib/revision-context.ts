import { STAGES, type Stage } from "../../../../../src/contracts/index.js";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import type { Workflow } from "../../../../../src/workflow/index.js";
import type { WorkbenchContent } from "@/features/workbench";
import { submitRevision, type RevisionSubmission } from "@/features/artifacts";

export type RevisionContext = {
  projectId: string;
  threadId: string;
  stage: Stage;
  version: number;
  /** Ordinary-message labels describe the server's target without selecting the explicit revision API. */
  route?: "message";
  diagnosis?: { diagnosisId: string; issueIds: string[] };
};
// undefined follows the visible content and routing snapshot; null freezes a draft without a target.
export type RevisionDraft = { text: string; context?: RevisionContext | null };
/** Mirrors run-routing.ts: first stage with a pending version after its adopted version, in reverse stored order. */
export function pendingMessageTarget(stages: Workflow): Pick<RevisionContext, "stage" | "version"> | null {
  for (const stage of STAGES) {
    const state = stages[stage];
    const version = [...state.versions].reverse().find(version => version > (state.adopted_version ?? 0) &&
      (state.reviews?.[version]?.status ?? (state.adopted_version === version ? "adopted" : "pending")) === "pending");
    if (version !== undefined) return { stage, version };
  }
  return null;
}
export function revisionContext(projectId: string, threadId: string, content: WorkbenchContent | null, project: ProjectDetail | null = null): RevisionContext | null {
  if (content?.kind === "stage" && content.version !== null)
    return { projectId, threadId, stage: content.stage, version: content.version };
  const pending = project ? pendingMessageTarget(project.stages) : null;
  return pending ? { projectId, threadId, ...pending, route: "message" } : null;
}
export function currentRevisionContext(draft: RevisionDraft, following: RevisionContext | null): RevisionContext | null {
  return draft.context === undefined ? following : draft.context;
}
export function revisionDraftReducer(draft: RevisionDraft, action:
  | { type: "edit"; text: string; following: RevisionContext | null }
  | { type: "clear-diagnosis" }
  | { type: "diagnosis"; context: RevisionContext }
  | { type: "sent" }
): RevisionDraft {
  switch (action.type) {
    case "edit": return { text: action.text, context: action.text.length || draft.context?.diagnosis
      ? currentRevisionContext(draft, action.following) : undefined };
    case "clear-diagnosis": {
      if (!draft.context?.diagnosis) return draft;
      const { diagnosis: _diagnosis, ...context } = draft.context;
      return { ...draft, context };
    }
    case "diagnosis": return { ...draft, context: action.context };
    case "sent": return { text: "" };
  }
}
export async function sendWithRevisionContext(input: {
  text: string;
  context: RevisionContext | null;
  project: ProjectDetail | null;
  loaded: boolean;
  busy?: boolean;
  runReason?: string | null;
  sendMessage: (text: string) => Promise<unknown>;
}): Promise<RevisionSubmission | void> {
  const { context, project } = input;
  if (!context || context.route === "message") { await input.sendMessage(input.text); return; }
  if (!project) throw new Error("请等项目加载完成后再修改。");
  return submitRevision({ ...context, project, text: input.text, loaded: input.loaded, busy: input.busy, runReason: input.runReason });
}
