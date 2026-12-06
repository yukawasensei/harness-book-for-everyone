import assert from "node:assert/strict";
import { test } from "node:test";
import { WorkspaceProjects } from "./agent-v2/project.js";
import { RunRecords } from "./project/run-records.js";
import { fixture } from "./testing/fixtures.js";

test("项目运行记录保持行限额与脱敏，并公开上下文压缩指标", t => {
  const f = fixture();
  t.after(f.cleanup);
  const project = new WorkspaceProjects(f.dir, String).create("运行记录");
  const run_id = "runtime";
  project.history.publish({ type: "run_started", run_id, data: { model: "offline", message_id: "idea" } });
  project.workspace.appendSystem("runs/runtime.jsonl", [
    JSON.stringify({ type: "run_start", prompt: "普通提示", headers: { Authorization: "Bearer synthetic-secret" } }),
    JSON.stringify({ type: "compaction", turn: 2, tokens_before: 100, tokens_after: 30 }),
    JSON.stringify({ type: "long", content: "文字".repeat(9000) }),
    "坏行",
  ].join("\n") + "\n");
  project.history.publish({ type: "run_finished", run_id, data: { stop_reason: "stop", duration_ms: 123, turns: 2 } });
  const records = new RunRecords(project);
  assert.equal(records.list().records[0].stop_reason, "stop");
  assert.throws(() => records.read("../runtime"), /不存在/);
  const result = records.read(run_id);
  assert.deepEqual(result.compactions, [{ turn: 2, tokens_before: 100, tokens_after: 30 }]);
  assert.doesNotMatch(JSON.stringify(result), /synthetic-secret/);
  assert.equal(result.events[0].event?.prompt, "普通提示");
  assert.equal(result.events[2].truncations?.[0].original_length, 18_000);
  assert.equal(result.events[3].error, "invalid_json");
  assert.equal(result.truncated, true);
});
