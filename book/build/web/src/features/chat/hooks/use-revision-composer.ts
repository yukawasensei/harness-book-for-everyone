import { useEffect, useReducer, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { readerMessage, type RevisionSubmission } from "@/features/artifacts";
import { useWorkbenchContent } from "@/features/workbench";
import { revisionContext, revisionDraftReducer, currentRevisionContext, type RevisionContext } from "../lib/revision-context";

export type DiagnosisContextRequest = { context: RevisionContext; nonce: number };
export type RevisionSend = (text: string, context?: RevisionContext | null, loaded?: boolean) => Promise<RevisionSubmission | void> | void;

export function useRevisionComposer(project: ProjectDetail | null, threadId: string, diagnosisRequest: DiagnosisContextRequest | null | undefined, onSend: RevisionSend) {
  const [draft, dispatch] = useReducer(revisionDraftReducer, { text: "" });
  const projectId = project?.id ?? "";
  const content = useWorkbenchContent(projectId);
  const following = revisionContext(projectId, threadId, content, project);
  const context = currentRevisionContext(draft, following);
  const [loadedTarget, setLoadedTarget] = useState<string | null>(null);
  const [localError, setLocalError] = useState("");
  const [staging, setStaging] = useState<Extract<RevisionSubmission, { status: "needs-staging" }> | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const pending = useRef<typeof staging>(null);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  const targetKey = context && context.route !== "message" ? JSON.stringify([context.projectId, context.stage, context.version]) : null;
  const targetPath = context && context.route !== "message" ? `/api/projects/${encodeURIComponent(context.projectId)}/stages/${context.stage}/versions/${context.version}` : null;
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; pending.current?.cancel(); };
  }, []);
  useEffect(() => {
    if (!targetPath) return;
    const controller = new AbortController();
    void api(targetPath, undefined, controller.signal).then(() => {
      if (!controller.signal.aborted) { setLoadedTarget(targetKey); setLocalError(""); }
    }).catch(error => {
      if (!controller.signal.aborted) setLocalError(error instanceof Error ? readerMessage(error.message) : "读取失败");
    });
    return () => controller.abort();
  }, [targetPath, targetKey]);
  useEffect(() => {
    if (!diagnosisRequest || inFlight.current || pending.current) return;
    dispatch({ type: "diagnosis", context: diagnosisRequest.context });
  }, [diagnosisRequest]);
  function edit(text: string) { dispatch({ type: "edit", text, following }); }
  async function handleSend(text: string) {
    if (inFlight.current || pending.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setLocalError("");
    try {
      const result = await onSend(text, context, targetKey !== null && loadedTarget === targetKey);
      if (!mounted.current) { if (result?.status === "needs-staging") result.cancel(); return; }
      if (result?.status === "needs-staging") {
        pending.current = result;
        setStaging(result);
      } else dispatch({ type: "sent" });
    } catch (error) {
      if (mounted.current) setLocalError(error instanceof Error ? readerMessage(error.message) : "发送失败");
    } finally { inFlight.current = false; if (mounted.current) setSubmitting(false); }
  }


  function cancelStaging() {
    if (confirming) return;
    pending.current?.cancel(); pending.current = null; setStaging(null);
  }
  async function confirmStaging(_reason: string, choice?: "resume" | "restart"): Promise<boolean> {
    if (inFlight.current || !choice || !pending.current) return false;
    inFlight.current = true; setConfirming(true); setLocalError("");
    try {
      await pending.current.continueWith(choice);
      if (mounted.current) { pending.current = null; setStaging(null); dispatch({ type: "sent" }); }
      return true;
    } catch (error) {
      if (mounted.current) setLocalError(error instanceof Error ? readerMessage(error.message) : "运行失败");
      return false;
    } finally { inFlight.current = false; if (mounted.current) setConfirming(false); }
  }
  return { text: draft.text, context, error: localError, staging, confirming, submitting, edit, send: handleSend,
    clear: () => dispatch({ type: "clear-diagnosis" }), cancelStaging, confirmStaging };
}
