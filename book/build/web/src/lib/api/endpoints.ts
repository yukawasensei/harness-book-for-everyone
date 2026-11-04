import type { Stage } from "../../../../src/contracts/index.js";
import type {
  MessageResponse,
  RunRecordResponse,
  RunRecordsResponse,
  ProjectDetail,
  ServerConfig,
  TimelineResponse,
  ThreadsResponse,
  ThreadSummary,
} from "../../../../src/server/protocol.js";
import { api, apiText } from "./client.js";

export const endpoints = {
  config: () => api<ServerConfig>("/api/config"),
  runRecords: {
    list: (id: string, signal?: AbortSignal) =>
      api<RunRecordsResponse>(`/api/projects/${encodeURIComponent(id)}/run-records`, undefined, signal),
    get: (id: string, recordId: string, signal?: AbortSignal) =>
      api<RunRecordResponse>(`/api/projects/${encodeURIComponent(id)}/run-records/${encodeURIComponent(recordId)}`, undefined, signal),
  },
  threads: {
    list: (id: string, signal?: AbortSignal) =>
      api<ThreadsResponse>(`/api/projects/${encodeURIComponent(id)}/threads`, undefined, signal),
    create: (id: string) => api<ThreadSummary>(`/api/projects/${encodeURIComponent(id)}/threads`, {}),
    rename: (id: string, threadId: string, title: string) =>
      api<ThreadSummary>(`/api/projects/${encodeURIComponent(id)}/threads/${encodeURIComponent(threadId)}`, { title }, undefined, "PATCH"),
  },
  projects: {
    list: (signal?: AbortSignal) => api<ProjectDetail[]>("/api/projects", undefined, signal),
    create: (body: { title?: string; message?: string }) => api<ProjectDetail>("/api/projects", body),
    get: (id: string, signal?: AbortSignal) =>
      api<ProjectDetail>(`/api/projects/${encodeURIComponent(id)}`, undefined, signal),
    timeline: (id: string, signal?: AbortSignal, threadId = "main") =>
      api<TimelineResponse>(`/api/projects/${encodeURIComponent(id)}/timeline?thread_id=${encodeURIComponent(threadId)}`, undefined, signal),
    message: (id: string, text: string, threadId?: string) =>
      api<MessageResponse>(`/api/projects/${encodeURIComponent(id)}/messages`, { text, ...(threadId ? { thread_id: threadId } : {}) }),
    abort: (id: string) => api(`/api/projects/${encodeURIComponent(id)}/abort`, {}),
    stageVersion: (id: string, stage: Stage, version: number, signal?: AbortSignal) =>
      api<unknown>(`/api/projects/${encodeURIComponent(id)}/stages/${stage}/versions/${version}`, undefined, signal),
    bibleImpact: (id: string, version: number, signal?: AbortSignal) =>
      api<NonNullable<ProjectDetail["bible_impact"]>>(`/api/projects/${encodeURIComponent(id)}/stages/bible/versions/${version}/impact`, undefined, signal),
    exportBoard: (id: string, version: number) =>
      apiText(`/api/projects/${encodeURIComponent(id)}/stages/board/versions/${version}/export?format=markdown`),
    run: (id: string, stage: Stage, body: unknown) =>
      api(`/api/projects/${encodeURIComponent(id)}/stages/${stage}/run`, body),
    review: (id: string, stage: Stage, operation: string, body: unknown) =>
      api(`/api/projects/${encodeURIComponent(id)}/stages/${stage}/${operation}`, body),
    rating: (id: string, stage: Stage, body: unknown) =>
      api(`/api/projects/${encodeURIComponent(id)}/stages/${stage}/rating`, body),
  },
};
