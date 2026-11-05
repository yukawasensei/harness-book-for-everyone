import type { Stage } from "../../../../src/contracts/index.js";
import type { StoredBrief } from "../../../../src/contracts/brief.js";
import type { DirectionSelection } from "../../../../src/contracts/directions.js";
import type { BriefDraftRecord } from "../../../../src/project/brief-drafts.js";
import type { DiagnosisRecord } from "../../../../src/project/diagnoses.js";
import type { DirectionState } from "../../../../src/project/directions.js";
import type {
  MessageResponse,
  RunInfo,
  RunRecordResponse,
  RunRecordsResponse,
  ProjectDetail,
  ServerConfig,
  TimelineResponse,
  ThreadsResponse,
  ThreadSummary,
} from "../../../../src/server/protocol.js";
import { api, apiText } from "./client.js";

export type DiagnosesResponse = { latest: DiagnosisRecord | null; history: DiagnosisRecord[] };

export type BriefResponse = {
  current_version: number | null;
  versions: number[];
  brief: StoredBrief | null;
  missing_required: string[];
};

export type BriefDraftResponse = {
  latest: BriefDraftRecord | null;
  history: BriefDraftRecord[];
};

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
    diagnosis: (id: string, stage: Stage, version: number, signal?: AbortSignal) =>
      api<DiagnosesResponse>(
        `/api/projects/${encodeURIComponent(id)}/stages/${stage}/versions/${version}/diagnosis`,
        undefined,
        signal,
      ),
    startDiagnosis: (id: string, stage: Stage, version: number) =>
      api(
        `/api/projects/${encodeURIComponent(id)}/stages/${stage}/versions/${version}/diagnosis`,
        {},
      ),
    brief: {
      get: (id: string, signal?: AbortSignal) =>
        api<BriefResponse>(`/api/projects/${encodeURIComponent(id)}/brief`, undefined, signal),
      put: (id: string, body: StoredBrief) =>
        api<BriefResponse>(`/api/projects/${encodeURIComponent(id)}/brief`, body, undefined, "PUT"),
      version: (id: string, version: number, signal?: AbortSignal) =>
        api<StoredBrief>(`/api/projects/${encodeURIComponent(id)}/brief/versions/${version}`, undefined, signal),
      draft: {
        get: (id: string, signal?: AbortSignal) =>
          api<BriefDraftResponse>(`/api/projects/${encodeURIComponent(id)}/brief/draft`, undefined, signal),
        start: (id: string, idea: string) =>
          api<RunInfo>(`/api/projects/${encodeURIComponent(id)}/brief/draft`, { idea }),
      },
    },
    directions: {
      get: (id: string, signal?: AbortSignal) =>
        api<DirectionState>(`/api/projects/${encodeURIComponent(id)}/stages/story/directions`, undefined, signal),
      select: (id: string, body: DirectionSelection) =>
        api<DirectionState>(`/api/projects/${encodeURIComponent(id)}/stages/story/directions/select`, body),
    },
  },
};
