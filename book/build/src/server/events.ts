import type { ServerResponse } from "node:http";
import { scrubSecrets } from "../agent/model.js";
import type { ProjectEvent } from "./protocol.js";

const MAX_PENDING_BYTES = 1024 * 1024;

/** 每项目递增序号；不承诺历史重放，重连后以项目快照为准。 */
export class ProjectEvents {
  constructor(private sanitize: (data: unknown) => unknown = data => data) {}
  private channels = new Map<string, { sequence: number; clients: Set<ServerResponse> }>();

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
    if (!response.write(frame) && response.writableLength > MAX_PENDING_BYTES) response.destroy();
  }

  connect(id: string, response: ServerResponse, snapshot: ProjectEvent) {
    response.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    });
    response.flushHeaders();
    const clients = this.channel(id).clients;
    clients.add(response);
    const heartbeat = setInterval(() => {
      this.write(response, ": heartbeat\n\n");
    }, 15_000);
    response.on("close", () => { clearInterval(heartbeat); clients.delete(response); });
    this.publish(id, snapshot, response);
  }

  close() {
    for (const channel of this.channels.values()) {
      for (const response of channel.clients) response.end();
    }
  }
}
