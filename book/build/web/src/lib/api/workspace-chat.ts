import type {
  WorkspaceAbortRequest,
  WorkspaceAbortResponse,
  WorkspaceAccepted,
  WorkspaceAdoptDeliveryRequest,
  WorkspaceAnswerQuestionRequest,
  WorkspaceCreateProjectRequest,
  WorkspaceFilesResponse,
  WorkspaceProject,
  WorkspaceRequestChangesRequest,
  WorkspaceSendMessageRequest,
  WorkspaceSkillsResponse,
  WorkspaceSnapshot,
  WorkspaceTimelineResponse,
} from "@server/protocol";
import { ApiError, api } from "./client.js";

let requestCounter = 0;

/** 生成每次发送或回复的幂等 request_id。 */
export function createRequestId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  requestCounter += 1;
  return `req_${Date.now().toString(36)}_${requestCounter.toString(36)}`;
}

const CODE_MESSAGES: Record<string, string> = {
  run_busy: "当前有运行正在进行中，请稍候或先停止。",
  run_not_active: "当前没有正在进行的运行。",
  card_closed: "该卡片已处理或已被新卡片取代。",
  request_id_conflict: "请求标识冲突，请重试。",
  version_conflict: "文件版本已变化，请核对后重试。",
  quota_exceeded: "已达到运行配额，请稍后重试。",
  path_denied: "路径不在允许的工作区范围内。",
};

/** 统一提取面向用户的中文接口错误文案。 */
export function formatApiError(error: unknown, fallback = "操作失败"): string {
  if (error instanceof ApiError) {
    if (error.message.trim()) return error.message;
    if (error.code && CODE_MESSAGES[error.code]) return CODE_MESSAGES[error.code];
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

const projectPath = (id: string) => `/api/projects/${encodeURIComponent(id)}`;

/** 新工作区契约的对话、项目与技能接口。 */
export const workspaceChatApi = {
  listProjects: (signal?: AbortSignal) =>
    api<WorkspaceProject[]>("/api/projects", undefined, signal),

  createProject: (body: WorkspaceCreateProjectRequest = {}) =>
    api<WorkspaceProject>("/api/projects", body, undefined, "POST"),

  getProject: (id: string, signal?: AbortSignal) =>
    api<WorkspaceProject>(projectPath(id), undefined, signal),

  renameProject: (id: string, title: string) =>
    api<WorkspaceProject>(projectPath(id), { title }, undefined, "PATCH"),

  deleteProject: (id: string) =>
    api<void>(projectPath(id), {}, undefined, "DELETE"),

  getTimeline: (id: string, signal?: AbortSignal) =>
    api<WorkspaceTimelineResponse>(`${projectPath(id)}/timeline`, undefined, signal),

  sendMessage: (id: string, body: WorkspaceSendMessageRequest) =>
    api<WorkspaceAccepted>(`${projectPath(id)}/messages`, body, undefined, "POST"),

  abortRun: (id: string, body: WorkspaceAbortRequest) =>
    api<WorkspaceAbortResponse>(`${projectPath(id)}/abort`, body, undefined, "POST"),

  answerQuestion: (id: string, questionId: string, body: WorkspaceAnswerQuestionRequest) =>
    api<WorkspaceAccepted>(
      `${projectPath(id)}/questions/${encodeURIComponent(questionId)}/answer`,
      body,
      undefined,
      "POST",
    ),

  adoptDelivery: (id: string, deliveryId: string, body: WorkspaceAdoptDeliveryRequest = {}) =>
    api<WorkspaceSnapshot>(
      `${projectPath(id)}/deliveries/${encodeURIComponent(deliveryId)}/adopt`,
      body,
      undefined,
      "POST",
    ),

  requestDeliveryChanges: (
    id: string,
    deliveryId: string,
    body: WorkspaceRequestChangesRequest,
  ) =>
    api<WorkspaceAccepted>(
      `${projectPath(id)}/deliveries/${encodeURIComponent(deliveryId)}/request-changes`,
      body,
      undefined,
      "POST",
    ),

  listSkills: (signal?: AbortSignal) =>
    api<WorkspaceSkillsResponse>("/api/skills", undefined, signal),

  listFiles: (id: string, signal?: AbortSignal) =>
    api<WorkspaceFilesResponse>(`${projectPath(id)}/files`, undefined, signal),
};
