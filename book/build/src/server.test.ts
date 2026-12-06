import assert from "node:assert/strict";
import { test } from "node:test";
import { createLocalServer } from "./server/index.js";
import { localAllowedOrigins } from "./server/http.js";
import { fixture } from "./testing/fixtures.js";

test("本机同源守卫接受配置端口，拒绝外站来源，配置接口可离线读取", async t => {
  const f = fixture();
  const app = createLocalServer({ root: f.dir, demo: true, hosting: { mode: "local" } });
  t.after(async () => { await app.close(); f.cleanup(); });
  const origin = await app.listen(0);
  assert.ok(localAllowedOrigins("127.0.0.1:3001", "5175").includes("http://localhost:5175"));
  assert.equal((await fetch(origin + "/api/config", { headers: { Origin: "https://other.example" } })).status, 403);
  const response = await fetch(origin + "/api/config");
  assert.equal(response.status, 200);
  assert.equal((await response.json()).mode, "demo");
});
