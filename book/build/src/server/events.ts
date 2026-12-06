import type { ServerResponse } from "node:http";
import type { ProjectWorkspace } from "../agent-v2/project.js";
import { writeServerLog, type ServerLogger } from "./diagnostics.js";

const MAX_PENDING_BYTES = 1024 * 1024;

/** Journal sequences remain stable across reconnects and server restarts. */
export class ProjectEvents {
  private readonly open = new Map<() => void, ProjectWorkspace>();
  constructor(private log: ServerLogger = writeServerLog) {}

  connect(project: ProjectWorkspace, response: ServerResponse, after: number, request_id: string) {
    const started = performance.now();
    const project_id = project.meta.id;
    let reason = "client-close";
    let dispose: (() => void) | undefined;
    let closed = false;
    const end = () => {
      reason = "server-close";
      cleanup();
      response.end();
    };
    const cleanup = () => {
      if (closed) return;
      closed = true;
      clearInterval(heartbeat);
      dispose?.();
      this.open.delete(end);
    };
    const log = (event: string, extra = {}) => this.log({ event, request_id, project_id,
      duration_ms: Math.round(performance.now() - started), pending_bytes: response.writableLength, ...extra });
    const destroy = (why: string, error?: unknown) => {
      if (closed) return;
      reason = why;
      log("sse.destroy", { reason, error });
      cleanup();
      response.destroy();
    };
    const write = (frame: string) => {
      if (closed || response.destroyed) return;
      try {
        if (!response.write(frame) && response.writableLength > MAX_PENDING_BYTES) destroy("backpressure");
      } catch (error) { destroy("error", error); }
    };
    const heartbeat = setInterval(() => write(": heartbeat\n\n"), 15_000);
    this.open.set(end, project);
    response.once("close", () => { cleanup(); log("sse.close", { reason }); });
    response.on("error", error => destroy("error", error));
    try {
      response.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform",
        "Connection": "keep-alive", "X-Accel-Buffering": "no" });
      response.flushHeaders();
      log("sse.open");
      dispose = project.history.connect(after, event => write(`id: ${event.seq}\ndata: ${JSON.stringify(event)}\n\n`));
      if (closed) dispose();
    } catch (error) { destroy("error", error); throw error; }
  }

  close(project?: ProjectWorkspace) {
    for (const [end, owner] of this.open) if (!project || owner === project) end();
  }
}
