import { routeCreative } from "./creative-routes.js";
import { authenticate, hostingFromEnv, publicData, TenantQuota, validateHosting, type HostingOptions } from "./hosting.js";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { WorkspaceProblem, WorkspaceProjects, missing } from "../agent-v2/project.js";
import { WorkspacePathError } from "../agent-v2/workspace.js";
import { WorkspaceSkills } from "../agent-v2/skills.js";
import { RunRecords } from "../project/run-records.js";
import { ProjectEvents } from "./events.js";
import { body, guardLocalRequest, HttpError, json } from "./http.js";
import { WorkspaceRuns, type WorkspaceScript } from "./runs.js";
import { configuredModelLabel, scrubSecrets } from "../agent/model.js";
import { writeServerLog, type ServerLogger } from "./diagnostics.js";
import { invalid, routeWorkspaceFiles, stringField } from "./workspace-files.js";
import { redactTrace } from "./trace-secrets.js";
import type { WorkspaceErrorResponse } from "./protocol.js";

export interface ServerOptions {
  root: string;
  demo?: boolean;
  hosting?: HostingOptions;
  script?: WorkspaceScript;
}

export function createLocalServer(options: ServerOptions) {
  const hosting = options.hosting ?? hostingFromEnv();
  validateHosting(hosting);
  const hosted = hosting.mode === "hosted";
  const modelLabel = configuredModelLabel(options.root, Boolean(options.demo || options.script));
  const secrets = Object.values(hosting.tokens ?? {});
  const log: ServerLogger = entry => writeServerLog(entry, secrets);
  const clean = (text: string) => String(redactTrace(publicData(text, options.root, secrets)));
  const redactOutput = (text: string) => secrets.reduce((value, secret) => value.replaceAll(secret, "[REDACTED]"), scrubSecrets(text));
  const skills = new WorkspaceSkills();
  const events = new ProjectEvents(log);
  const contexts = new Map<string, { projects: WorkspaceProjects; runs: WorkspaceRuns; quota?: TenantQuota }>();
  function context(user: string) {
    let value = contexts.get(user);
    if (!value) {
      const projects = new WorkspaceProjects(options.root, clean, hosted ? user : undefined);
      const quota = hosted ? new TenantQuota(options.root, user, hosting) : undefined;
      const runs = new WorkspaceRuns({ ...options, skills, modelLabel,
        reserve: quota ? id => quota.reserve(id) : undefined });
      value = { projects, runs, quota };
      contexts.set(user, value);
    }
    return value;
  }
  if (!hosted) context("local");

  const server = createServer((request, response) => {
    const requestId = randomUUID();
    let projectId: string | undefined;
    const send = (status: number, value: unknown) => json(response, status, value, redactOutput);
    void route().catch(error => {
      const response_started = response.headersSent;
      if (response_started || !(error instanceof WorkspaceProblem || error instanceof WorkspacePathError || error instanceof HttpError)) {
        log({ event: "request.error", request_id: requestId, project_id: projectId, method: request.method, response_started, error });
      }
      if (response_started) { response.end(); return; }
      if (error instanceof WorkspaceProblem) send(error.status, error.payload);
      else if (error instanceof WorkspacePathError) send(403, { code: "path_denied", error: clean(error.message) });
      else if (error instanceof HttpError) {
        const codes: Partial<Record<number, WorkspaceErrorResponse["code"]>> = {
          400: "invalid_request", 401: "unauthorized", 403: "forbidden", 404: "not_found", 429: "quota_exceeded",
        };
        send(error.status, { code: codes[error.status] ?? "invalid_request", error: clean(error.message) });
      } else {
        send(500, { code: "internal_error", error: "服务内部错误，请检查本地项目与会话记录" });
      }
    });

    async function route() {
      if (!hosted) guardLocalRequest(request);
      else if (request.headers.origin && request.headers.origin !== hosting.origin) throw new HttpError(403, "拒绝其他站点的请求，请检查站点来源配置");
      const user = hosted ? authenticate(request, hosting) : "local";
      const { projects, runs, quota } = context(user);
      const url = new URL(request.url ?? "/", "http://127.0.0.1");
      let parts: string[];
      try { parts = url.pathname.split("/").filter(Boolean).map(part => decodeURIComponent(part)); }
      catch { invalid("路径编码不合法"); }
      const method = request.method;
      if (await routeCreative(request, parts, options.root, hosted, send)) return;
      if (method === "GET" && url.pathname === "/api/config") {
        return send(200, { mode: options.demo ? "demo" : "model", deployment: hosting.mode, user_id: hosted ? user : undefined,
          runnable_stages: [], model: modelLabel });
      }
      if (method === "GET" && url.pathname === "/api/skills") return send(200, { skills: skills.list() });
      if (method === "GET" && url.pathname === "/api/quota" && quota) return send(200, quota.snapshot());
      if (url.pathname === "/api/projects") {
        if (method === "GET") return send(200, projects.list());
        if (method === "POST") {
          const input = await body(request);
          const title = input.title === undefined ? "新任务" : stringField(input.title, "title", 200).trim();
          return send(201, projects.create(title).detail());
        }
      }
      if (parts[0] !== "api" || parts[1] !== "projects" || !parts[2]) missing("接口不存在");
      projectId = parts[2];
      const project = projects.get(projectId), remainder = parts.slice(3);
      if (!remainder.length && method === "PATCH") {
        const input = await body(request);
        const title = stringField(input.title, "title", 200).trim();
        return send(200, projects.get(projectId).rename(title));
      }
      if (!remainder.length && method === "DELETE") {
        request.resume();
        runs.idle(project);
        projects.archive(projectId);
        runs.disposeProject(projectId);
        events.close(project);
        response.writeHead(204, { "Cache-Control": "no-store" }).end();
        return;
      }
      if (await routeWorkspaceFiles(project, remainder, url, request, response, send, redactOutput)) return;
      if (method === "GET") switch (remainder.join("/")) {
        case "": return send(200, project.detail());
        case "timeline": return send(200, { events: project.history.events, cursor: project.history.cursor });
        case "events": {
          const raw = request.headers["last-event-id"] ?? url.searchParams.get("after") ?? "0";
          const after = Number(raw);
          if (typeof raw !== "string" || !/^\d+$/.test(raw) || !Number.isSafeInteger(after) || after > project.history.cursor)
            invalid("SSE 游标无效");
          return events.connect(project, response, after, requestId);
        }
      }
      if (method === "GET" && remainder[0] === "run-records") {
        const records = new RunRecords(project);
        if (remainder.length === 1) return send(200, records.list());
        if (remainder.length === 2) return send(200, records.read(remainder[1]));
      }
      if (method === "POST") {
        if (remainder.length === 1 && remainder[0] === "messages") {
          const input = await body(request);
          if (input.refs !== undefined && (!Array.isArray(input.refs) || input.refs.length > 200)) invalid("refs 须为文件路径数组");
          return send(202, runs.send(project, {
            text: stringField(input.text, "text", 8000), request_id: stringField(input.request_id, "request_id", 200),
            skill_id: input.skill_id === undefined ? undefined : stringField(input.skill_id, "skill_id", 80),
            refs: input.refs?.map((path: unknown) => stringField(path, "refs")),
          }));
        }
        if (remainder.length === 1 && remainder[0] === "abort") {
          const input = await body(request);
          return send(202, runs.abort(project, stringField(input.run_id, "run_id", 80)));
        }
        if (remainder.length === 3) {
          const [kind, id, action] = remainder;
          if (kind === "questions" && action === "answer") {
            const input = await body(request);
            return send(202, runs.answer(project, id, stringField(input.option_id, "option_id", 80), stringField(input.request_id, "request_id", 200)));
          }
          if (kind === "deliveries" && action === "adopt") {
            const input = await body(request);
            if (input.force !== undefined && input.force !== true) invalid("force 只接受 true");
            const { status, snapshot } = project.adopt(id, input.force as true | undefined);
            return send(status, snapshot);
          }
          if (kind === "deliveries" && action === "request-changes") {
            const input = await body(request);
            return send(202, runs.revise(project, id, stringField(input.text, "text", 8000), stringField(input.request_id, "request_id", 200)));
          }
        }
      }
      missing("接口不存在");
    }
  });

  return {
    server,
    async listen(port = 3001) {
      await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, hosted ? hosting.host ?? "127.0.0.1" : "127.0.0.1", () => { server.off("error", reject); resolve(); });
      });
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("服务监听失败");
      return `http://${address.family === "IPv6" ? `[${address.address}]` : address.address}:${address.port}`;
    },
    async close() {
      const closed = new Promise<void>((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
      });
      events.close();
      await Promise.all([...contexts.values()].map(({ runs }) => runs.close()));
      server.closeIdleConnections();
      await closed;
    },
  };
}
