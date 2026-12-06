import assert from "node:assert/strict";
import { test } from "node:test";
import { createLocalServer } from "./server/index.js";
import { fixture } from "./testing/fixtures.js";

test("云端项目与 SSE 沿用鉴权和租户隔离，日配额只在受理运行时扣次数", async t => {
  const f = fixture();
  const tokens = { a: "synthetic-tenant-a-example", b: "synthetic-tenant-b-example" };
  const app = createLocalServer({ root: f.dir, demo: true, hosting: { mode: "hosted", tokens, dailyRuns: 1 } });
  t.after(async () => { await app.close(); f.cleanup(); });
  const origin = await app.listen(0);
  const request = (path: string, tenant?: keyof typeof tokens, payload?: object) => fetch(origin + path, {
    method: payload ? "POST" : "GET",
    headers: { ...(tenant ? { Authorization: "Bearer " + tokens[tenant] } : {}),
      ...(payload ? { "Content-Type": "application/json" } : {}) },
    body: payload && JSON.stringify(payload),
  });
  assert.equal((await request("/api/projects")).status, 401);
  const created = await request("/api/projects", "a", { title: "隔离项目" });
  assert.equal(created.status, 201);
  const path = "/api/projects/" + (await created.json()).id;
  assert.equal((await request(path + "/events")).status, 401);
  assert.equal((await request(path + "/events", "b")).status, 404);
  assert.equal((await fetch(origin + path, { method: "DELETE", headers: { Authorization: "Bearer " + tokens.b } })).status, 404);
  assert.equal((await request(path + "/file?path=brief.md", "b")).status, 404);
  assert.equal((await request(path + "/file?path=brief.md", "a")).status, 200);
  assert.equal((await (await request("/api/quota", "a")).json()).runs, 0);
  assert.equal((await request(path + "/messages", "a", { request_id: "idea", text: "候车亭" })).status, 202);
  const second = await request("/api/projects", "a", { title: "另一项目" });
  const path2 = "/api/projects/" + (await second.json()).id;
  assert.equal((await request(path2 + "/messages", "a", { request_id: "idea", text: "下集" })).status, 429);
  assert.equal((await (await request("/api/quota", "a")).json()).runs, 1);
  assert.equal((await (await request("/api/quota", "b")).json()).runs, 0);
});
