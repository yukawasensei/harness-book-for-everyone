import assert from "node:assert/strict";
import type { ServerResponse } from "node:http";
import { test } from "node:test";
import { createLocalServer } from "./server/index.js";
import { WorkspaceProjects } from "./agent-v2/project.js";
import { ProjectEvents } from "./server/events.js";
import { fixture } from "./testing/fixtures.js";

for (const headersSent of [false, true]) test(`HTTP 异常（headersSent=${headersSent}）记录 ISO 时间与脱敏堆栈`, async t => {
  const f = fixture();
  const project = new WorkspaceProjects(f.dir, String).create("观测");
  const lines: string[] = [];
  t.mock.method(process.stderr, "write", (line: string) => {
    if (typeof line === "string" && line.startsWith("{")) lines.push(line);
    return true;
  });
  const app = createLocalServer({ root: f.dir, demo: true, hosting: { mode: "local", tokens: { test: "synthetic-hosted-token" } } });
  const fail = () => { throw new Error("storage failed password=synthetic-password\nCookie: sid=synthetic-cookie\nprovider rejected synthetic-hosted-token"); };
  if (headersSent) t.mock.method(ProjectEvents.prototype, "connect", (_id: string, response: ServerResponse) => {
    response.writeHead(200, { "Content-Type": "text/event-stream" });
    response.flushHeaders();
    fail();
  });
  else t.mock.method(WorkspaceProjects.prototype, "list", fail);
  try {
    const base = await app.listen(0);
    const response = await fetch(base + (headersSent ? `/api/projects/${project.meta.id}/events` : "/api/projects"));
    assert.equal(response.status, headersSent ? 200 : 500);
    assert.doesNotMatch(await response.text(), /storage failed|synthetic-/);
    assert.equal(lines.length, 1);
    assert.equal(lines[0].split("\n").length, 2);
    const record = JSON.parse(lines[0]);
    assert.equal(record.event, "request.error");
    assert.equal(record.method, "GET");
    assert.equal(record.response_started, headersSent);
    if (headersSent) assert.equal(record.project_id, project.meta.id);
    assert.ok(record.request_id);
    assert.equal(new Date(record.timestamp).toISOString(), record.timestamp);
    assert.match(record.error.stack, /storage failed[\s\S]*server-observability\.test\.ts/);
    assert.match(lines[0], /REDACTED/);
    assert.doesNotMatch(lines[0], /synthetic-(?:password|cookie|hosted-token)/);
  } finally { await app.close(); f.cleanup(); }
});
