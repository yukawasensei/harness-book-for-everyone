import { routeCreative } from "./creative-routes.js";
import { DEFAULT_THREAD_ID } from "../project/threads.js";
import { ProjectFormatUnsupported } from "../project/format.js";
import { authenticate, hostingFromEnv, publicData, TenantQuota, validateHosting, type HostingOptions } from "./hosting.js";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { ProjectStore } from "../project/store.js";
import { RunRecords } from "../project/run-records.js";
import { STAGE_PROMPTS } from "../agent/prompts.js";
import type { Stage } from "../contracts/index.js";
import { ProjectEvents } from "./events.js";
import { body, guardLocalRequest, HttpError, json, validation } from "./http.js";
import { StageRuns, type SessionFactory } from "./runs.js";
import { ProjectTimeline } from "./timeline.js";
import { configuredModelLabel, scrubSecrets } from "../agent/model.js";
import { routeStage } from "./stage-routes.js";
import { writeServerLog, type ServerLogger } from "./diagnostics.js";

export interface ServerOptions {
  root: string;
  store?: ProjectStore;
  sessionFactory?: SessionFactory;
  demo?: boolean;
  hosting?: HostingOptions;
}

/** 工厂不会监听端口。local 固定 loopback；hosted 使用显式监听配置。 */
export function createLocalServer(options: ServerOptions) {
  const hosting = options.hosting ?? hostingFromEnv();
  validateHosting(hosting);
  const hosted = hosting.mode === "hosted";
  const modelLabel = configuredModelLabel(options.root, Boolean(options.demo));
  const log: ServerLogger = entry => writeServerLog(entry, Object.values(hosting.tokens ?? {}));
  if (hosted && options.store) throw new Error("hosted 必须使用按用户分区的 ProjectStore");
  const sanitize = (data: unknown) => hosted ? publicData(data, options.root, Object.values(hosting.tokens!)) : data;
  const contexts = new Map<string, { store: ProjectStore; events: ProjectEvents; runs: StageRuns; quota?: TenantQuota }>();
  function context(user: string) {
    let value = contexts.get(user);
    if (!value) {
      const store = hosted ? new ProjectStore(options.root, user) : options.store ?? new ProjectStore(options.root);
      const quota = hosted ? new TenantQuota(options.root, user, hosting) : undefined;
      const events = new ProjectEvents(sanitize, log);
      const cleanTimeline = (data: unknown) => JSON.parse(scrubSecrets(JSON.stringify(publicData(data, options.root, Object.values(hosting.tokens ?? {})))));
      const timeline = new ProjectTimeline(store, events, cleanTimeline);
      const runs = new StageRuns(options.root, store, events, options.sessionFactory, quota ? (id, stage) => quota.reserve(id, stage) : undefined, timeline);
      value = { store, events, runs, quota }; contexts.set(user, value);
    }
    return value;
  }
  if (!hosted) context("local");
  const server = createServer((request, response) => {
    const requestId = randomUUID();
    let projectId: string | undefined;
    const send = (status: number, data: unknown) => json(response, status, sanitize(data));
    void route().catch(error => {
      log({ event: "request.error", request_id: requestId, project_id: projectId, method: request.method, response_started: response.headersSent, error });
      if (response.headersSent) { response.end(); return; }
      if (error instanceof ProjectFormatUnsupported) send(409, { error: error.message, code: error.code });
      else if (error instanceof HttpError) send(error.status, { error: error.message });
      else send(500, { error: "服务内部错误，请检查本地项目与会话记录" });
    });
    async function route() {
      if (!hosted) guardLocalRequest(request);
      else if (request.headers.origin && request.headers.origin !== hosting.origin) throw new HttpError(403, "拒绝其他站点的请求，请检查站点来源配置");
      const user = hosted ? authenticate(request, hosting) : "local";
      const { store, events, runs, quota } = context(user);
      const url = new URL(request.url ?? "/", "http://127.0.0.1");
      let parts: string[];
      try { parts = url.pathname.split("/").filter(Boolean).map(part => decodeURIComponent(part)); }
      catch { throw new HttpError(400, "路径编码不合法"); }
      if (await routeCreative(request, parts, options.root, hosted, send)) return;
      const method = request.method;
      if (method === "GET" && url.pathname === "/api/config") {
        return send(200, {
          mode: options.demo ? "demo" : "model",
          deployment: hosting.mode, user_id: hosted ? user : undefined,
          runnable_stages: Object.keys(STAGE_PROMPTS).filter(stage => STAGE_PROMPTS[stage as Stage] !== null),
          model: modelLabel,
        });
      }
      if (url.pathname === "/api/quota" && method === "GET" && quota) return send(200, quota.snapshot());
      if (url.pathname === "/api/projects") {
        if (method === "GET") return send(200, store.list().map(project => runs.detail(project.id)));
        if (method === "POST") {
          const input = await body(request);
          const message = input.message;
          if (message !== undefined && (typeof message !== "string" || !message.trim() || message.length > 8000)) throw new HttpError(400, "首条消息需为 1–8000 字文本");
          const title = input.title ?? (typeof message === "string" ? Array.from(message.trim()).slice(0, 20).join("") : "新任务");
          if (typeof title !== "string" || !title.trim() || title.length > 200) {
            throw new HttpError(400, "项目标题需为 1–200 字文本");
          }
          const project = store.create(title);
          if (typeof message === "string") await runs.message(project.id, message.trim());
          return send(201, runs.detail(project.id));
        }
      }
      if (parts[0] !== "api" || parts[1] !== "projects" || !parts[2]) throw new HttpError(404, "接口不存在");
      const id = parts[2];
      projectId = id;
      validation(() => store.projectDir(id));
      try { store.load(id); }
      catch (error) {
        if (error instanceof Error && error.message.startsWith("项目不存在：")) throw new HttpError(404, hosted ? "项目不存在" : error.message);
        throw error;
      }
      if (parts[3] === "run-records" && method === "GET") {
        const records = new RunRecords(store, sanitize);
        if (parts.length === 4) return send(200, validation(() => records.list(id)));
        if (parts.length === 5) return send(200, validation(() => records.read(id, parts[4])));
      }
      if (parts[3] === "brief") {
        if (parts.length === 5 && parts[4] === "draft") {
          if (method === "GET") return send(200, store.briefDrafts.read(id));
          if (method === "POST") {
            const input = await body(request);
            if (Object.keys(input).some(key => key !== "idea") || typeof input.idea !== "string" || !input.idea.trim() || input.idea.length > 8000)
              throw new HttpError(400, "起草只接受 idea：1–8000 字点子文本");
            return send(202, await runs.start(id, "story", "", undefined, { briefDraftIdea: input.idea.trim() }));
          }
        }
        if (parts.length === 4 && method === "GET") return send(200, validation(() => store.readBrief(id)));
        if (parts.length === 4 && method === "PUT") {
          const input = await body(request); runs.assertIdle(id);
          validation(() => store.saveBrief(id, input));
          runs.notify(id); return send(200, store.readBrief(id));
        }
        if (parts.length === 6 && parts[4] === "versions" && method === "GET") {
          if (!/^[1-9][0-9]*$/.test(parts[5]) || !Number.isSafeInteger(Number(parts[5]))) throw new HttpError(400, "版本号必须为正整数");
          return send(200, validation(() => store.readBriefVersion(id, Number(parts[5]))));
        }
      }
      const threadFor = (value: unknown) => {
        if (value !== undefined && typeof value !== "string") throw new HttpError(400, "会话 ID 必须为文本");
        return validation(() => store.threads.get(id, value as string | undefined)).id;
      };
      if (parts[3] === "threads") {
        if (parts.length === 4 && method === "GET") return send(200, { threads: store.threads.list(id), default_thread_id: DEFAULT_THREAD_ID });
        if (parts.length === 4 && method === "POST") {
          const input = await body(request);
          if (input.title !== undefined && typeof input.title !== "string") throw new HttpError(400, "会话标题必须为文本");
          const thread = validation(() => store.threads.create(id, input.title as string | undefined));
          runs.notify(id, thread.id); return send(201, thread);
        }
        if (parts.length === 5 && method === "PATCH") {
          const input = await body(request);
          if (typeof input.title !== "string") throw new HttpError(400, "会话标题必须为文本");
          const thread = validation(() => store.threads.rename(id, parts[4], input.title as string));
          runs.notify(id, thread.id); return send(200, thread);
        }
        if (parts.length === 6 && parts[5] === "timeline" && method === "GET") {
          const threadId = threadFor(parts[4]);
          return send(200, { items: runs.timeline.read(id, threadId), thread_id: threadId });
        }
      }
      if (parts.length === 4 && parts[3] === "ratings" && method === "GET") return send(200, store.exportRatings(id));
      if (parts.length === 3 && method === "GET") return send(200, runs.detail(id));
      if (parts.length === 4 && parts[3] === "timeline" && method === "GET") {
        const threadId = threadFor(url.searchParams.get("thread_id") ?? undefined);
        return send(200, { items: runs.timeline.read(id, threadId), thread_id: threadId });
      }
      if (parts.length === 4 && parts[3] === "messages" && method === "POST") {
        const input = await body(request);
        if (typeof input.text !== "string" || !input.text.trim() || input.text.length > 8000) throw new HttpError(400, "消息需为 1–8000 字文本");
        return send(200, await runs.message(id, input.text.trim(), threadFor(input.thread_id)));
      }
      if (parts.length === 4 && parts[3] === "events" && method === "GET") {
        events.connect(id, response, { type: "project_state", project: runs.detail(id) }, requestId);
        return;
      }
      if (parts.length === 4 && parts[3] === "abort" && method === "POST") {
        await body(request);
        return send(202, runs.abort(id));
      }
      if (await routeStage({ parts, method, id, url, request, response, store, runs, threadFor, sanitize, respond: send })) return;
      throw new HttpError(404, "接口不存在");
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
      await Promise.all([...contexts.values()].map(async ({ runs, events }) => { await runs.close(); events.close(); }));
      server.closeIdleConnections();
      await closed;
    },
  };
}
