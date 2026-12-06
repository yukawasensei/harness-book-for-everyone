import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { WorkspaceProject, WorkspaceTimelineResponse } from "@server/protocol";
import {
  applyWorkspaceEvent,
  connectWorkspaceEvents,
  formatApiError,
  queryKeys,
  workspaceChatApi,
  type WorkspaceConnection,
} from "@/lib/api";
import { aggregateTimeline } from "../lib/aggregate-timeline";
import {
  useWorkspaceActions,
  type DeliveryConflictState,
  type SendMessagePayload,
} from "./use-workspace-actions";

export type { DeliveryConflictState, SendMessagePayload };

export function useProjectWorkspace(projectId: string) {
  const client = useQueryClient();
  const [connection, setConnection] = useState<WorkspaceConnection>("connecting");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stopping, setStopping] = useState(false);
  const [deliveryConflict, setDeliveryConflict] = useState<DeliveryConflictState | null>(null);
  const feedRef = useRef<ReturnType<typeof connectWorkspaceEvents> | null>(null);

  const projectQuery = useQuery<WorkspaceProject>({
    queryKey: queryKeys.project(projectId),
    enabled: Boolean(projectId),
    queryFn: ({ signal }) => workspaceChatApi.getProject(projectId, signal),
  });

  const timelineQuery = useQuery<WorkspaceTimelineResponse>({
    queryKey: queryKeys.timeline(projectId),
    enabled: false,
    queryFn: ({ signal }) => workspaceChatApi.getTimeline(projectId, signal),
  });

  useEffect(() => {
    if (!projectId) return;
    setLoading(true);
    setError("");
    setDeliveryConflict(null);
    const live = connectWorkspaceEvents(projectId, {
      onSnapshot: snapshot => {
        client.setQueryData(queryKeys.timeline(projectId), snapshot);
        setLoading(false);
        setError("");
      },
      onEvent: event => {
        applyWorkspaceEvent(client, projectId, event);
        if (event.type === "delivery" || event.type === "delivery_decided" || event.type === "card_superseded") {
          setDeliveryConflict(null);
        }
      },
      onConnection: status => {
        setConnection(status);
        if (status === "live") setError("");
      },
      onError: err => {
        setLoading(false);
        setError(formatApiError(err, "连接工作区事件失败"));
      },
    });
    feedRef.current = live;
    return () => {
      live.close();
      feedRef.current = null;
    };
  }, [projectId, client]);

  const project = projectQuery.data ?? null;
  const rawEvents = timelineQuery.data?.events;
  const aggregated = useMemo(
    () => aggregateTimeline(rawEvents ?? [], project?.active_run),
    [rawEvents, project?.active_run],
  );
  const running = Boolean(project?.active_run);
  useEffect(() => {
    if (!running) setStopping(false);
  }, [running]);

  const actions = useWorkspaceActions({
    projectId,
    project,
    connection,
    client,
    resync: () => feedRef.current?.resync(),
    setError,
    setStopping,
    setDeliveryConflict,
  });

  return {
    project,
    connection,
    loading,
    error,
    stopping,
    running,
    deliveryConflict,
    entries: aggregated.entries,
    pendingCard: aggregated.pendingCard,
    ...actions,
  };
}
