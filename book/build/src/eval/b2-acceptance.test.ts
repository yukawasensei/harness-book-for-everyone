import assert from "node:assert/strict";
import { test } from "node:test";
import { observeLength } from "../../scripts/b2-acceptance.js";
import { WorkspaceProjects } from "../agent-v2/project.js";
import { RunRecords } from "../project/run-records.js";
import { TRACE_LIMITS } from "../project/trace-reader.js";
import { fixture } from "../testing/fixtures.js";

test("运行记录预览截断时从原始追踪核对 length，缺少证据记为未知", t => {
  const f = fixture();
  t.after(f.cleanup);
  const project = new WorkspaceProjects(f.dir, String).create("评测追踪");
  const run_id = "eval-run";
  const path = `runs/${run_id}.jsonl`;
  const result = { reason: "awaiting_review", turns: 2 } as const;
  project.history.publish({ type: "run_started", run_id, data: { model: "offline", message_id: "idea" } });

  const prefix = [
    JSON.stringify({ type: "run_start", run_id }),
    JSON.stringify({ type: "assistant", turn: 1, stop_reason: "toolUse" }),
    ...Array<string>(TRACE_LIMITS.events).fill(JSON.stringify({ type: "tool", turn: 1, name: "read_file" })),
  ].join("\n") + "\n";
  const ending = JSON.stringify({ type: "run_end", run_id, stop_reason: result.reason, turns: result.turns }) + "\n";
  project.workspace.writeSystem(path, prefix + ending);
  assert.equal(new RunRecords(project).read(run_id).truncated, true);
  assert.equal(observeLength(project, run_id, result), null);

  for (const [stop_reason, expected] of [["length", true], ["stop", false]] as const) {
    const assistant = JSON.stringify({ type: "assistant", turn: 2, stop_reason });
    project.workspace.writeSystem(path, `${prefix}${assistant}\n${ending}`);
    assert.equal(observeLength(project, run_id, result), expected);
  }
});
