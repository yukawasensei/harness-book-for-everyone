import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { STAGES, type Stage } from "../../../../../src/contracts/index.js";
import type { DirectionSelection } from "../../../../../src/contracts/directions.js";
import type { ProjectDetail, ServerConfig, TimelineItem } from "../../../../../src/server/protocol.js";
import { api, applyProjectEvent, connectProject, endpoints, queryKeys, threadTimeline, type Connection } from "@/lib/api";
import { readerMessage } from "@/features/artifacts";
import type { TimelineRow } from "../lib/append-event.js";
import { useSendMessage } from "./use-messages";
import { updateThreadRows } from "./thread-events";
import { useTimeline } from "./use-timeline";

const errorMessage = (error: unknown) => error instanceof Error ? readerMessage(error.message) : "操作失败";

const connectionLabel: Record<Connection, string> = {
  connecting: "正在连接", live: "实时事件已连接", polling: "正在重新连接…",
};

type DraftRequest = { stage: Stage; version: number; anchor: null; view: "preview" };

/** 输入框占位：按运行中 / 待审阅 / 待更新 / 全部采用切换。 */
export function composerPlaceholder(project: ProjectDetail | null): string {
  if (project?.running) return "正在生成草稿，请稍候…";
  const stages = Object.values(project?.stages ?? {});
  if (stages.some(s => s.status === "pending_review")) {
    return "直接输入修改意见，例如：把第二场的对话改得更紧凑…";
  }
  if (stages.some(s => s.status === "stale")) {
    return "有工序待更新，请先看右侧提示；也可以写下修改意见";
  }
  if (stages.length > 0 && stages.every(s => s.status === "adopted")) {
    return "全部完成。可以导出分镜板，或写下想改的地方";
  }
  return "描述你想拍的短片，例如题材、主角或一个画面…";
}

/** SSE 和轮询共用版本增量；首份快照只作基线，不打开历史稿件。 */
export function newDraftRequests(previous: ProjectDetail | null, next: ProjectDetail): DraftRequest[] {
  if (!previous || previous.id !== next.id) return [];
  return STAGES.flatMap(stage => {
    const version = next.stages[stage].versions.at(-1);
    const before = previous.stages[stage].versions.at(-1) ?? 0;
    return version !== undefined && version > before
      ? [{ stage, version, anchor: null, view: "preview" as const }] : [];
  });
}

/** 中栏：SSE + 时间线 + 发消息 + 审阅。 */
export function useProjectWorkspace(id: string, config: ServerConfig, threadId = "main") {
  const client = useQueryClient();
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [connection, setConnection] = useState<Connection>("connecting");
  const [error, setError] = useState("");
  const [liveRows, setLiveRows] = useState<TimelineRow[]>([]);
  const [draftRequests, setDraftRequests] = useState<DraftRequest[]>([]);
  const feed = useRef<ReturnType<typeof connectProject> | null>(null);
  const timelineQuery = useTimeline(id, { polling: connection === "polling", threadId });
  const sendMessage = useSendMessage(id, threadId);

  useEffect(() => {
    let previous: ProjectDetail | null = null;
    const invalidate = () => {
      void client.invalidateQueries({ queryKey: queryKeys.timeline(id, threadId) });
      void client.invalidateQueries({ queryKey: queryKeys.project(id) });
    };
    const live = connectProject(id, {
      state: next => {
        const requests = newDraftRequests(previous, next);
        previous = next;
        setProject(next);
        client.setQueryData(queryKeys.project(id), next);
        if (requests.length) setDraftRequests(requests);
      },
      event: event => {
        applyProjectEvent(client, id, event);
        setLiveRows(current => updateThreadRows(current, event, threadId));
      },
      connection: setConnection,
      error: message => setError(readerMessage(message)),
      poll: () => { void client.invalidateQueries({ queryKey: queryKeys.timeline(id, threadId) }); },
      resync: invalidate,
    });
    feed.current = live;
    return () => { live.close(); feed.current = null; };
  }, [id, threadId, client]);

  const items: TimelineItem[] = threadTimeline(timelineQuery.data?.items ?? [], threadId);
  const placeholder = composerPlaceholder(project);

  async function send(text: string) {
    setError("");
    try {
      await sendMessage.mutateAsync(text);
      await feed.current?.refresh();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  function abort() {
    void api(`/api/projects/${encodeURIComponent(id)}/abort`, {})
      .then(() => feed.current?.refresh())
      .catch(err => setError(errorMessage(err)));
  }

  async function adopt(stage: Stage, version: number) {
    setError("");
    try {
      await endpoints.projects.review(id, stage, "adopt", { version, thread_id: threadId });
      await feed.current?.refresh();
      void client.invalidateQueries({ queryKey: queryKeys.timeline(id, threadId) });
      void client.invalidateQueries({ queryKey: queryKeys.project(id) });
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function discard(stage: Stage, version: number) {
    setError("");
    try {
      await endpoints.projects.review(id, stage, "discard", { version, thread_id: threadId });
      await feed.current?.refresh();
      void client.invalidateQueries({ queryKey: queryKeys.timeline(id, threadId) });
      void client.invalidateQueries({ queryKey: queryKeys.project(id) });
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function requestChanges(stage: Stage, version: number, note: string) {
    setError("");
    try {
      await send(note);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function selectDirection(selection: DirectionSelection) {
    setError("");
    try {
      await endpoints.projects.directions.select(id, selection);
      await endpoints.projects.run(id, "story", { thread_id: threadId });
      await feed.current?.refresh();
      void client.invalidateQueries({ queryKey: queryKeys.timeline(id, threadId) });
      void client.invalidateQueries({ queryKey: queryKeys.project(id) });
      void client.invalidateQueries({ queryKey: queryKeys.directions(id) });
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return {
    project, connection, error, liveRows, items, placeholder, draftRequests,
    loading: timelineQuery.isLoading,
    sending: sendMessage.isPending,
    running: !!project?.running,
    connectionLabel: `${connectionLabel[connection]} · ${config.mode === "demo" ? "演示" : "模型"}`,
    send, abort, adopt, discard, requestChanges, selectDirection,
  };
}
