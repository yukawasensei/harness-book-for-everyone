import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { ServerConfig, WorkspaceProject } from "@server/protocol";
import {
  ApiError,
  createRequestId,
  endpoints,
  formatApiError,
  queryKeys,
  workspaceChatApi,
} from "@/lib/api";
import { rememberSelectedProject, restoreSelectedProject } from "../lib/project-selection.js";
import { useProjects } from "./use-projects";

export interface CreateProjectOptions {
  skillId?: string;
  refs?: string[];
}

/** 左侧项目列表、鉴权配置、新建项目及重命名/删除操作。 */
export function useStudioSession() {
  const client = useQueryClient();
  const projectsQuery = useProjects();
  const restoredRef = useRef(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [authRevision, setAuthRevision] = useState(0);
  const [id, setProjectId] = useState("");
  const [config, setConfig] = useState<ServerConfig | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);

  const setId = useCallback((projectId: string) => {
    setProjectId(projectId || "");
  }, []);

  const projects = projectsQuery.data;

  useEffect(() => {
    const controller = new AbortController();
    void endpoints.config().then(settings => {
      if (controller.signal.aborted) return;
      setAuthRequired(settings.deployment === "hosted");
      setConfig(settings);
      client.setQueryData(queryKeys.config, settings);
    }).catch(err => {
      if (!controller.signal.aborted) {
        setError(formatApiError(err, "无法读取服务配置"));
        if (err instanceof ApiError && err.status === 401) setAuthRequired(true);
      }
    });
    return () => controller.abort();
  }, [authRevision, client]);

  useEffect(() => {
    if (projectsQuery.isError && projectsQuery.error) {
      setError(formatApiError(projectsQuery.error, "无法读取项目列表"));
      if (projectsQuery.error instanceof ApiError && projectsQuery.error.status === 401) {
        setAuthRequired(true);
      }
    }
  }, [projectsQuery.isError, projectsQuery.error]);

  useEffect(() => {
    if (restoredRef.current || !projects?.length) return;
    restoredRef.current = true;
    const restored = restoreSelectedProject(projects);
    if (restored) setId(restored);
  }, [projects, setId]);

  useEffect(() => {
    if (id && projects && !projects.some(project => project.id === id)) {
      setId("");
    }
  }, [id, projects, setId]);

  useEffect(() => {
    if (id) rememberSelectedProject(id);
  }, [id]);

  async function create(idea?: string, options?: CreateProjectOptions) {
    setCreating(true);
    setError("");
    try {
      const text = idea?.trim();
      const title = text ? Array.from(text).slice(0, 20).join("") : "新项目";
      const project = await workspaceChatApi.createProject({ title });
      if (text) {
        await workspaceChatApi.sendMessage(project.id, {
          text,
          request_id: createRequestId(),
          ...(options?.skillId ? { skill_id: options.skillId } : {}),
          ...(options?.refs?.length ? { refs: options.refs } : {}),
        });
      }
      client.setQueryData<WorkspaceProject[]>(queryKeys.projects, list =>
        list ? [project, ...list.filter(item => item.id !== project.id)] : [project],
      );
      setId(project.id);
      void client.invalidateQueries({ queryKey: queryKeys.projects });
      return project;
    } catch (err) {
      setError(formatApiError(err, "创建项目失败"));
      throw err;
    } finally {
      setCreating(false);
    }
  }

  async function renameProject(projectId: string, title: string) {
    const updated = await workspaceChatApi.renameProject(projectId, title);
    client.setQueryData<WorkspaceProject[]>(queryKeys.projects, list =>
      list?.map(item => (item.id === projectId ? updated : item)) ?? list,
    );
    client.setQueryData<WorkspaceProject>(queryKeys.project(projectId), updated);
    void client.invalidateQueries({ queryKey: queryKeys.projects });
  }

  async function deleteProject(projectId: string) {
    await workspaceChatApi.deleteProject(projectId);
    client.setQueryData<WorkspaceProject[]>(queryKeys.projects, list =>
      list?.filter(item => item.id !== projectId) ?? list,
    );
    if (id === projectId) setId("");
    void client.invalidateQueries({ queryKey: queryKeys.projects });
  }

  function reconnect() {
    setId("");
    setConfig(null);
    setError("");
    void client.resetQueries({ queryKey: queryKeys.projects });
    setAuthRevision(value => value + 1);
  }

  return {
    authRequired,
    authRevision,
    projects: projects ?? [],
    id,
    setId,
    config,
    error,
    creating,
    create,
    renameProject,
    deleteProject,
    reconnect,
  };
}
