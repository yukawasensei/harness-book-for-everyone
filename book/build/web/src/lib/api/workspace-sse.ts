import type { QueryClient } from "@tanstack/react-query";
import type {
  WorkspaceEvent,
  WorkspaceProject,
  WorkspaceTimelineResponse,
} from "@server/protocol";
import { authorizationHeaders } from "./client.js";
import { queryKeys } from "./query-keys.js";
import { workspaceChatApi } from "./workspace-chat.js";

export type WorkspaceConnection = "connecting" | "live" | "reconnecting";

export interface ParsedSseFrame {
  id?: number;
  data: string;
}

/** 解析文本流中的 SSE 帧；忽略心跳注释帧，保留末尾不完整片段。 */
export function parseSseFrames(buffer: string): { frames: ParsedSseFrame[]; rest: string } {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const frames: ParsedSseFrame[] = [];
  let cursor = 0;
  for (;;) {
    const boundary = normalized.indexOf("\n\n", cursor);
    if (boundary === -1) break;
    const rawFrame = normalized.slice(cursor, boundary);
    cursor = boundary + 2;
    if (!rawFrame.trim()) continue;
    let id: number | undefined;
    const dataLines: string[] = [];
    for (const line of rawFrame.split("\n")) {
      if (line.startsWith(":")) continue;
      if (line.startsWith("id:")) {
        const parsed = Number(line.slice(3).trim());
        if (Number.isSafeInteger(parsed)) id = parsed;
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).replace(/^ /, ""));
      }
    }
    if (dataLines.length > 0) {
      frames.push({ ...(id !== undefined ? { id } : {}), data: dataLines.join("\n") });
    }
  }
  return { frames, rest: normalized.slice(cursor) };
}

/** 按 seq 去重并升序合并事件，推进游标。 */
export function mergeWorkspaceEvents(
  current: WorkspaceTimelineResponse | undefined,
  incoming: readonly WorkspaceEvent[],
): WorkspaceTimelineResponse {
  const bySeq = new Map<number, WorkspaceEvent>();
  for (const event of current?.events ?? []) bySeq.set(event.seq, event);
  let maxSeq = current?.cursor ?? 0;
  for (const event of incoming) {
    if (event.seq > maxSeq) maxSeq = event.seq;
    if (!bySeq.has(event.seq)) bySeq.set(event.seq, event);
  }
  const events = [...bySeq.values()].sort((a, b) => a.seq - b.seq);
  return { events, cursor: maxSeq };
}

export interface WorkspaceEventHandlers {
  onSnapshot: (snapshot: WorkspaceTimelineResponse) => void;
  onEvent: (event: WorkspaceEvent) => void;
  onConnection: (status: WorkspaceConnection) => void;
  onError?: (error: unknown) => void;
}

export interface ConnectWorkspaceOptions {
  fetchImpl?: typeof fetch;
  getTimeline?: (id: string, signal?: AbortSignal) => Promise<WorkspaceTimelineResponse>;
  retryMs?: number;
}

/** 先拉取 timeline 拿到 cursor，再以 after + Last-Event-ID 建连或续接 SSE 流。 */
export function connectWorkspaceEvents(
  projectId: string,
  handlers: WorkspaceEventHandlers,
  options: ConnectWorkspaceOptions = {},
) {
  const fetchFn = options.fetchImpl ?? fetch;
  const loadTimeline = options.getTimeline ?? workspaceChatApi.getTimeline;
  const baseRetryMs = options.retryMs ?? 1500;
  const seenSeqs = new Set<number>();
  let disposed = false;
  let lastSeq = 0;
  let attempt = 0;
  let controller: AbortController | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  const ingest = (event: WorkspaceEvent) => {
    if (seenSeqs.has(event.seq)) return;
    seenSeqs.add(event.seq);
    if (event.seq > lastSeq) lastSeq = event.seq;
    handlers.onEvent(event);
  };

  async function openStream(isReconnect: boolean) {
    if (disposed) return;
    const ctrl = new AbortController();
    controller = ctrl;
    try {
      if (attempt === 0 && !isReconnect) {
        const snapshot = await loadTimeline(projectId, ctrl.signal);
        if (disposed || ctrl.signal.aborted) return;
        for (const event of snapshot.events) seenSeqs.add(event.seq);
        lastSeq = Math.max(lastSeq, snapshot.cursor);
        handlers.onSnapshot(snapshot);
      }
      const url = `/api/projects/${encodeURIComponent(projectId)}/events?after=${lastSeq}`;
      const headers: Record<string, string> = {
        ...authorizationHeaders(),
        Accept: "text/event-stream",
        ...(isReconnect && lastSeq > 0 ? { "Last-Event-ID": String(lastSeq) } : {}),
      };
      const response = await fetchFn(url, { headers, signal: ctrl.signal });
      if (!response.ok || !response.body) throw new Error(`事件流连接失败：${response.status}`);
      attempt = 0;
      handlers.onConnection("live");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done || disposed || ctrl.signal.aborted) break;
          buffer += decoder.decode(value, { stream: true });
          const { frames, rest } = parseSseFrames(buffer);
          buffer = rest;
          for (const frame of frames) {
            const parsed = JSON.parse(frame.data) as WorkspaceEvent;
            ingest(parsed);
          }
        }
      } finally {
        await reader.cancel().catch(() => {});
      }
      if (!disposed && !ctrl.signal.aborted) throw new Error("事件流已断开");
    } catch (error) {
      if (disposed || ctrl.signal.aborted) return;
      handlers.onConnection("reconnecting");
      handlers.onError?.(error);
      attempt += 1;
      const delay = Math.min(5000, baseRetryMs * attempt);
      retryTimer = setTimeout(() => { void openStream(true); }, delay);
    }
  }

  handlers.onConnection("connecting");
  void openStream(false);

  return {
    resync() {
      if (disposed) return;
      clearTimeout(retryTimer);
      controller?.abort();
      void openStream(lastSeq > 0);
    },
    close() {
      disposed = true;
      clearTimeout(retryTimer);
      controller?.abort();
    },
  };
}

function patchActiveRun(
  project: WorkspaceProject,
  event: WorkspaceEvent,
): WorkspaceProject {
  if (event.type === "run_started" && event.run_id) {
    return { ...project, updated_at: event.at, active_run: { id: event.run_id, started_at: event.at, status: "running" } };
  }
  if (event.type === "run_stopping" && project.active_run) {
    return { ...project, active_run: { ...project.active_run, status: "stopping" } };
  }
  if (event.type === "run_finished") {
    return { ...project, updated_at: event.at, active_run: null };
  }
  return project;
}

/** 将工作区 SSE 事件写入 timeline 缓存，并按契约失效 files / file / snapshots。 */
export function applyWorkspaceEvent(
  client: QueryClient,
  projectId: string,
  event: WorkspaceEvent,
) {
  client.setQueryData<WorkspaceTimelineResponse>(queryKeys.timeline(projectId), current =>
    mergeWorkspaceEvents(current, [event]),
  );
  if (event.type === "file_changed") {
    void client.invalidateQueries({ queryKey: queryKeys.files(projectId) });
    void client.invalidateQueries({ queryKey: queryKeys.file(projectId, event.data.path) });
  } else if (event.type === "validation") {
    void client.invalidateQueries({ queryKey: queryKeys.files(projectId) });
    const paths = new Set(event.data.check.issues.map(issue => issue.path));
    for (const path of paths) {
      void client.invalidateQueries({ queryKey: queryKeys.file(projectId, path) });
    }
  } else if (event.type === "delivery_decided") {
    void client.invalidateQueries({ queryKey: queryKeys.snapshots(projectId) });
  }
  if (event.type === "run_started" || event.type === "run_stopping" || event.type === "run_finished") {
    client.setQueryData<WorkspaceProject>(queryKeys.project(projectId), prev =>
      prev ? patchActiveRun(prev, event) : prev,
    );
    client.setQueryData<WorkspaceProject[]>(queryKeys.projects, list =>
      list?.map(item => (item.id === projectId ? patchActiveRun(item, event) : item)) ?? list,
    );
  }
  if (event.type === "run_finished" || event.type === "question_answered" || event.type === "delivery_decided") {
    void client.invalidateQueries({ queryKey: queryKeys.project(projectId) });
    void client.invalidateQueries({ queryKey: queryKeys.projects });
  }
}
