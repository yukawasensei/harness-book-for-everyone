import type { RunRecordResponse, RunRecordsResponse, ServerConfig } from "@server/protocol";
import { api } from "./client.js";

export const endpoints = {
  config: () => api<ServerConfig>("/api/config"),
  runRecords: {
    list: (id: string, signal?: AbortSignal) =>
      api<RunRecordsResponse>(`/api/projects/${encodeURIComponent(id)}/run-records`, undefined, signal),
    get: (id: string, recordId: string, signal?: AbortSignal) =>
      api<RunRecordResponse>(`/api/projects/${encodeURIComponent(id)}/run-records/${encodeURIComponent(recordId)}`, undefined, signal),
  },
};
