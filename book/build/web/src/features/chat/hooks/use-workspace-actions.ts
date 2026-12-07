import { useState } from "react";
import type { QueryClient } from "@tanstack/react-query";
import type { WorkspaceChangedFile, WorkspaceProject } from "@server/protocol";
import {
  ApiError,
  createRequestId,
  formatApiError,
  queryKeys,
  workspaceChatApi,
  type WorkspaceConnection,
} from "@/lib/api";

export interface DeliveryConflictState {
  deliveryId: string;
  changed: WorkspaceChangedFile[];
  message: string;
}

export interface SendMessagePayload {
  text: string;
  skillId?: string;
  refs?: string[];
}

export function useWorkspaceActions(opts: {
  projectId: string;
  project: WorkspaceProject | null;
  connection: WorkspaceConnection;
  client: QueryClient;
  resync: () => void;
  setError: (msg: string) => void;
  setStopping: (stopping: boolean) => void;
  setDeliveryConflict: (state: DeliveryConflictState | null) => void;
}) {
  const { projectId, project, connection, client, resync, setError, setStopping, setDeliveryConflict } = opts;
  const [sending, setSending] = useState(false);
  const [cardBusy, setCardBusy] = useState(false);

  async function send(payload: SendMessagePayload) {
    const text = payload.text.trim();
    if (!text) return;
    setError("");
    setSending(true);
    try {
      await workspaceChatApi.sendMessage(projectId, {
        text,
        request_id: createRequestId(),
        ...(payload.skillId ? { skill_id: payload.skillId } : {}),
        ...(payload.refs?.length ? { refs: payload.refs } : {}),
      });
      void client.invalidateQueries({ queryKey: queryKeys.project(projectId) });
      void client.invalidateQueries({ queryKey: queryKeys.projects });
      if (connection !== "live") resync();
    } catch (err) {
      setError(formatApiError(err, "发送消息失败"));
      throw err;
    } finally {
      setSending(false);
    }
  }

  async function abort() {
    const runId = project?.active_run?.id;
    if (!runId) return;
    setError("");
    setStopping(true);
    try {
      await workspaceChatApi.abortRun(projectId, { run_id: runId });
      void client.invalidateQueries({ queryKey: queryKeys.project(projectId) });
    } catch (err) {
      setStopping(false);
      setError(formatApiError(err, "停止运行失败"));
    }
  }

  async function answerQuestion(questionId: string, optionId: string) {
    setError("");
    setCardBusy(true);
    try {
      await workspaceChatApi.answerQuestion(projectId, questionId, {
        option_id: optionId,
        request_id: createRequestId(),
      });
      void client.invalidateQueries({ queryKey: queryKeys.project(projectId) });
      if (connection !== "live") resync();
    } catch (err) {
      setError(formatApiError(err, "提交回答失败"));
    } finally {
      setCardBusy(false);
    }
  }

  async function adoptDelivery(deliveryId: string, options?: { force?: boolean }) {
    setError("");
    setCardBusy(true);
    try {
      await workspaceChatApi.adoptDelivery(projectId, deliveryId, options?.force ? { force: true } : {});
      setDeliveryConflict(null);
      void client.invalidateQueries({ queryKey: queryKeys.snapshots(projectId) });
      void client.invalidateQueries({ queryKey: queryKeys.project(projectId) });
      if (connection !== "live") resync();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.code === "version_conflict") {
        const details = err.details as { changed?: WorkspaceChangedFile[] } | undefined;
        setDeliveryConflict({
          deliveryId,
          changed: Array.isArray(details?.changed) ? details.changed : [],
          message: err.message || "交稿文件在交稿后已有改动",
        });
      } else {
        setError(formatApiError(err, "采用交稿失败"));
      }
    } finally {
      setCardBusy(false);
    }
  }

  async function requestDeliveryChanges(deliveryId: string, text: string) {
    const note = text.trim();
    if (!note) return;
    setError("");
    setCardBusy(true);
    try {
      await workspaceChatApi.requestDeliveryChanges(projectId, deliveryId, {
        text: note,
        request_id: createRequestId(),
      });
      setDeliveryConflict(null);
      void client.invalidateQueries({ queryKey: queryKeys.project(projectId) });
      if (connection !== "live") resync();
    } catch (err) {
      setError(formatApiError(err, "提交修改意见失败"));
      throw err;
    } finally {
      setCardBusy(false);
    }
  }

  return {
    sending, cardBusy, send, abort, answerQuestion, adoptDelivery, requestDeliveryChanges,
    cancelDeliveryConflict: () => setDeliveryConflict(null),
  };
}
