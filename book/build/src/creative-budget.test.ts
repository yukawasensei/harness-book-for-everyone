import assert from "node:assert/strict";
import { test } from "node:test";
import { WorkspaceProjects } from "./agent-v2/project.js";
import { WorkspaceSkills } from "./agent-v2/skills.js";
import { loadCreativeCases } from "./creative/cases.js";
import { invoke, type Runtime } from "./creative/call.js";
import { WorkspaceRuns } from "./server/runs.js";
import { fixture, packageRoot } from "./testing/fixtures.js";
import { RunRecords } from "./project/run-records.js";

function completion(content: string, tokens: number) {
  const chunks = [
    { id: "offline", model: "qwen3.8:27b", choices: [{ index: 0, delta: { role: "assistant", content }, finish_reason: null }] },
    { id: "offline", model: "qwen3.8:27b", choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
      usage: { prompt_tokens: tokens, completion_tokens: 2, total_tokens: tokens + 2 } },
  ];
  return new Response(chunks.map(chunk => `data: ${JSON.stringify(chunk)}\n\n`).join("") + "data: [DONE]\n\n",
    { headers: { "content-type": "text/event-stream" } });
}

test("直出与工作区会话都向 Ollama 发送 max_tokens", async t => {
  const f = fixture();
  t.after(f.cleanup);
  const requests: Record<string, unknown>[] = [];
  t.mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
    requests.push(JSON.parse(String(init.body)));
    return completion("完成", 10);
  });
  const model = { provider: "ollama", id: "qwen3.8:27b" };
  const skills = new WorkspaceSkills();
  const project = new WorkspaceProjects(f.dir, String).create("请求预算");
  const runtime: Runtime = { root: packageRoot, project, skills, spec: loadCreativeCases(packageRoot)[0],
    calls: [], options: { fake: false, model, maxTokens: 8192 } };
  const direct = await invoke(runtime, "story", "single", { prompt: "参数测试", direct: { system: "离线测试", fakeText: "" } });
  assert.equal(direct.stop_reason, "stop", direct.errors.join("\n"));
  const runs = new WorkspaceRuns({ root: packageRoot, skills, modelLabel: "Ollama", selected: model, maxTokens: 8192 });
  try {
    runs.send(project, { text: "参数测试", request_id: "budget" });
    assert.equal((await runs.wait(project))?.reason, "stop");
  } finally { await runs.close(); }
  assert.equal(requests.length, 2);
  for (const payload of requests) {
    assert.equal(payload.max_tokens, 8192);
    assert.equal(payload.max_completion_tokens, undefined);
  }
});

test("持续会话触发 SDK 自动压缩，运行详情记录压缩前后 token", async t => {
  const f = fixture();
  t.after(f.cleanup);
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return completion(calls > 8 ? "先前会话简述：保留简报和最新任务。" : "收到。", calls === 8 ? 30_000 : 4_000);
  });
  const project = new WorkspaceProjects(f.dir, String).create("压缩验收");
  const runs = new WorkspaceRuns({ root: packageRoot, skills: new WorkspaceSkills(), modelLabel: "Ollama",
    selected: { provider: "ollama", id: "qwen3.8:27b" } });
  try {
    for (let index = 1; index <= 8; index++) {
      const request_id = String(index);
      const accepted = runs.send(project, { request_id, text: `第 ${request_id} 轮：` + "Storyboard note. ".repeat(700) });
      assert.equal((await runs.wait(project))?.reason, "stop");
      if (index === 8) {
        const detail = new RunRecords(project).read(accepted.run_id);
        assert.equal(detail.compactions?.length, 1);
        const compressed = detail.compactions[0];
        assert.equal(compressed.turn, 1);
        assert.ok(compressed.tokens_before > compressed.tokens_after && compressed.tokens_after > 0);
      }
    }
    assert.equal(calls, 9);
  } finally { await runs.close(); }
});
