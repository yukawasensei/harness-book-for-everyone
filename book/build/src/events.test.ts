import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import type { ServerResponse } from "node:http";
import { test, type TestContext } from "node:test";
import { WorkspaceProjects } from "./agent-v2/project.js";
import { fixture } from "./testing/fixtures.js";
import { ProjectEvents } from "./server/events.js";

const event = { type: "run_started" as const, run_id: "run", data: { model: "fake", message_id: "idea" } };

function loggingFixture(t: TestContext) {
  const lines: string[] = [];
  t.mock.method(process.stderr, "write", (line: string) => { lines.push(line); return true; });
  const storage = fixture();
  const project = new WorkspaceProjects(storage.dir, String).create("SSE");
  project.history.publish(event);
  const events = new ProjectEvents();
  const emitter = new EventEmitter();
  const response = Object.assign(emitter, {
    writableLength: 0, destroyed: false,
    write() { return true; },
    destroy() { this.destroyed = true; emitter.emit("close"); },
    writeHead() {}, flushHeaders() {}, end() { emitter.emit("close"); },
  });
  t.after(() => { events.close(); storage.cleanup(); });
  const records = () => lines.map(line => {
    assert.equal(line.split("\n").length, 2, "每个日志事件只占一行");
    return JSON.parse(line);
  });
  return { events, project, response, records, lines, connect: () => events.connect(project, response as unknown as ServerResponse, 0, "sse-request") };
}

test("SSE open/client-close 可关联，含 ISO 时间、持续时长、待发字节；正常推送与心跳不记日志", t => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  let now = 100;
  t.mock.method(performance, "now", () => now);
  const f = loggingFixture(t);
  f.connect();
  f.project.history.publish(event);
  t.mock.timers.tick(30_000);
  assert.equal(f.records().length, 1);
  now += 30_000;
  f.response.writableLength = 123;
  f.response.emit("close");
  f.response.emit("close");
  const records = f.records();
  assert.deepEqual(records.map(row => row.event), ["sse.open", "sse.close"]);
  assert.equal(records[1].reason, "client-close");
  assert.equal(records[1].pending_bytes, 123);
  assert.equal(records[0].duration_ms, 0);
  assert.equal(records[1].duration_ms, 30_000);
  for (const row of records) {
    assert.equal(row.project_id, f.project.meta.id);
    assert.ok(row.request_id);
    assert.equal(row.request_id, records[0].request_id);
    assert.equal(new Date(row.timestamp).toISOString(), row.timestamp);
    assert.ok(row.duration_ms >= 0);
  }
});

test("SSE 超限背压记录 destroy/close 的原始原因与缓冲大小", t => {
  const f = loggingFixture(t);
  f.response.writableLength = 2 * 1024 * 1024;
  t.mock.method(f.response, "write", () => false);
  f.connect();
  const records = f.records();
  assert.deepEqual(records.map(row => row.event), ["sse.open", "sse.destroy", "sse.close"]);
  for (const row of records.slice(1)) {
    assert.equal(row.reason, "backpressure");
    assert.equal(row.pending_bytes, 2 * 1024 * 1024);
  }
  assert.equal(f.response.destroyed, true);
});

for (const mode of ["emit", "throw"] as const) test(`SSE ${mode} 写入异常记录脱敏堆栈并清理连接`, t => {
  const f = loggingFixture(t);
  const error = new Error("write failed token=synthetic-token\nAuthorization: Bearer synthetic-bearer\nCookie: sid=synthetic-cookie");
  if (mode === "throw") t.mock.method(f.response, "write", () => { throw error; });
  f.connect();
  if (mode === "emit") f.response.emit("error", error);
  const records = f.records();
  assert.deepEqual(records.map(row => row.event), ["sse.open", "sse.destroy", "sse.close"]);
  assert.equal(records[1].reason, "error");
  assert.equal(records[2].reason, "error");
  assert.match(records[1].error.stack, /write failed[\s\S]*events\.test\.ts/);
  assert.match(f.lines.join(""), /REDACTED/);
  assert.doesNotMatch(f.lines.join(""), /synthetic-(?:token|bearer|cookie)/);
  const count = f.lines.length;
  f.project.history.publish(event);
  assert.equal(f.lines.length, count, "已断开的客户端不再写入或重复记录");
});

test("SSE 服务关闭与客户端断开分别归因", t => {
  const f = loggingFixture(t);
  f.connect();
  f.events.close();
  assert.equal(f.records().at(-1).reason, "server-close");
});

test("SSE 初始化异常记录 error 原因后继续交给 HTTP 异常分支", t => {
  const f = loggingFixture(t);
  t.mock.method(f.response, "flushHeaders", () => { throw new Error("header failed api_key=synthetic-key"); });
  assert.throws(f.connect, /header failed/);
  const records = f.records();
  assert.deepEqual(records.map(row => row.event), ["sse.destroy", "sse.close"]);
  assert.equal(records[0].reason, "error");
  assert.equal(records[1].reason, "error");
  assert.doesNotMatch(f.lines.join(""), /synthetic-key/);
});

test("SSE 写入暂时背压仍保留连接与已入队快照，持续积压才断开", () => {
  const storage = fixture();
  const project = new WorkspaceProjects(storage.dir, String).create("SSE");
  project.history.publish(event);
  const events = new ProjectEvents();
  const emitter = new EventEmitter();
  const response = Object.assign(emitter, {
    writableLength: 32_000, destroyed: false, frames: [] as string[],
    write(frame: string) { this.frames.push(frame); return false; },
    destroy() { this.destroyed = true; emitter.emit("close"); },
    writeHead() {}, flushHeaders() {}, end() { emitter.emit("close"); },
  });
  try {
    events.connect(project, response as unknown as ServerResponse, 0, "sse-request");
    assert.equal(response.destroyed, false, "write(false) 表示已入队，不能丢弃快照");
    response.writableLength = 0;
    project.history.publish(event);
    assert.equal(response.frames.length, 2);
    response.writableLength = 2 * 1024 * 1024;
    project.history.publish(event);
    assert.equal(response.destroyed, true, "真正慢客户端仍有缓冲上限");
  } finally { events.close(); storage.cleanup(); }
});
