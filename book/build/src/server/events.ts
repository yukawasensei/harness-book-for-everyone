import type { ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { scrubSecrets } from "../agent/model.js";
import type { ProjectEvent } from "./protocol.js";
import { writeServerLog, type ServerLogger } from "./diagnostics.js";

const MAX_PENDING_BYTES = 1024 * 1024;
type CloseReason = "client-close" | "backpressure" | "error" | "server-close";

/** 每项目递增序号；不承诺历史重放，重连后以项目快照为准。 */
export class ProjectEvents {
  constructor(private sanitize: (data: unknown) => unknown = data => data, private log: ServerLogger = writeServerLog) {}
  private channels = new Map<string, { sequence: number; clients: Set<ServerResponse> }>();
  private connections = new WeakMap<ServerResponse, {
    destroy: (reason: CloseReason, error?: unknown) => void;
    end: () => void;
  }>();

  private channel(id: string) {
    let channel = this.channels.get(id);
    if (!channel) {
      channel = { sequence: 0, clients: new Set() };
      this.channels.set(id, channel);
    }
    return channel;
  }

  publish(id: string, event: ProjectEvent, only?: ServerResponse) {
    const channel = this.channel(id);
    const frame = `id: ${++channel.sequence}\ndata: ${scrubSecrets(JSON.stringify(this.sanitize(event)))}\n\n`;
    for (const response of only ? [only] : channel.clients) {
      this.write(response, frame);
    }
  }

  private write(response: ServerResponse, frame: string) {
    if (response.destroyed) return;
    // false 表示数据已入队，等待 socket 排空；正常大快照也会超过 highWaterMark。
    // 只有持续积压超过上限才断开，避免慢客户端无限占用内存。
    try {
      if (!response.write(frame) && response.writableLength > MAX_PENDING_BYTES) this.connections.get(response)?.destroy("backpressure");
    } catch (error) { this.connections.get(response)?.destroy("error", error); }
  }

  connect(id: string, response: ServerResponse, snapshot: ProjectEvent, requestId = randomUUID()) {
    const openedAt = performance.now();
    const clients = this.channel(id).clients;
    let reason: CloseReason | undefined;
    let closed = false, destroying = false;
    const heartbeat = setInterval(() => { this.write(response, ": heartbeat\n\n"); }, 15_000);
    const cleanup = () => { clearInterval(heartbeat); clients.delete(response); };
    const log = (event: string, error?: unknown) => this.log({
      event, request_id: requestId, project_id: id, duration_ms: Math.round(performance.now() - openedAt),
      pending_bytes: response.writableLength, ...(reason ? { reason } : {}), ...(error === undefined ? {} : { error }),
    });
    const destroy = (why: CloseReason, error?: unknown) => {
      if (closed || destroying) return;
      reason = why; destroying = true;
      cleanup();
      log("sse.destroy", error);
      response.destroy();
    };
    this.connections.set(response, { destroy, end: () => {
      if (closed || destroying) return;
      reason = "server-close";
      cleanup();
      try { response.end(); } catch (error) { destroy("error", error); }
    } });
    response.once("close", () => {
      closed = true;
      reason ??= "client-close";
      cleanup();
      log("sse.close");
    });
    response.on("error", error => destroy("error", error));
    try {
      response.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no",
      });
      response.flushHeaders();
      if (closed || destroying) return;
      clients.add(response);
      log("sse.open");
      this.publish(id, snapshot, response);
    } catch (error) { destroy("error", error); throw error; }
  }

  close() {
    for (const channel of this.channels.values()) {
      for (const response of channel.clients) this.connections.get(response)?.end();
    }
  }
}
