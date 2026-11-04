import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import type { ServerResponse } from "node:http";
import { test } from "node:test";
import { ProjectEvents } from "./server/events.js";

test("SSE 写入暂时背压仍保留连接与已入队快照，持续积压才断开", () => {
  const events = new ProjectEvents();
  const emitter = new EventEmitter();
  const response = Object.assign(emitter, {
    writableLength: 32_000, destroyed: false, frames: [] as string[],
    write(frame: string) { this.frames.push(frame); return false; },
    destroy() { this.destroyed = true; emitter.emit("close"); },
    writeHead() {}, flushHeaders() {}, end() { emitter.emit("close"); },
  });
  const event = { type: "agent_start" as const, stage: "story" as const, run_id: "run" };
  try {
    events.connect("p", response as unknown as ServerResponse, event);
    assert.equal(response.destroyed, false, "write(false) 表示已入队，不能丢弃快照");
    response.writableLength = 0;
    events.publish("p", event);
    assert.equal(response.frames.length, 2);
    response.writableLength = 2 * 1024 * 1024;
    events.publish("p", event);
    assert.equal(response.destroyed, true, "真正慢客户端仍有缓冲上限");
  } finally { events.close(); }
});
