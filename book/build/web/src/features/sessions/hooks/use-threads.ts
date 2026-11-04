import { useState } from "react";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import type { ProjectDetail, ThreadSummary, ThreadsResponse } from "../../../../../src/server/protocol.js";
import { endpoints, queryKeys } from "@/lib/api";
import { readerMessage } from "@/features/artifacts";

export function useThreads(projects: ProjectDetail[], onSelect: (id: string, threadId: string) => void) {
  const client = useQueryClient();
  const [search, onSearchChange] = useState("");
  // 搜索需要覆盖收起的项目，因此所有项目索引都参与查询。
  const queries = useQueries({ queries: projects.map(project => ({
    queryKey: queryKeys.threads(project.id),
    queryFn: ({ signal }: { signal: AbortSignal }) => endpoints.threads.list(project.id, signal),
    staleTime: 30000,
  })) });
  const threadsByProject: Record<string, ThreadSummary[]> = {};
  const errors: Record<string, string> = {};
  const loadingProjects: string[] = [];
  projects.forEach((project, index) => {
    const query = queries[index];
    if (query.data) threadsByProject[project.id] = query.data.threads;
    if (query.isPending) loadingProjects.push(project.id);
    if (query.error) errors[project.id] = readerMessage(query.error.message);
  });
  function cacheThread(id: string, thread: ThreadSummary) {
    client.setQueryData<ThreadsResponse>(queryKeys.threads(id), current => ({
      default_thread_id: current?.default_thread_id ?? "main",
      threads: [...(current?.threads ?? []).filter(row => row.id !== thread.id), thread],
    }));
    void client.invalidateQueries({ queryKey: queryKeys.threads(id) });
  }
  async function onCreateThread(id: string) {
    const thread = await endpoints.threads.create(id);
    cacheThread(id, thread);
    onSelect(id, thread.id);
  }
  async function onRenameThread(id: string, threadId: string, title: string) {
    cacheThread(id, await endpoints.threads.rename(id, threadId, title));
  }
  return { threadsByProject, errors, loadingProjects, search, onSearchChange, onCreateThread, onRenameThread };
}
