import assert from "node:assert/strict";
import { test } from "node:test";
import { eventModels } from "../src/features/runs/lib/event-model.js";
import { recordModel } from "../src/features/runs/lib/record-model.js";
import { stopReason, STOP_REASONS } from "../src/features/runs/lib/stop-reason.js";
import { recordDetail, recordSummary, trace } from "./run-record-fixtures.js";

test("事件按文件顺序保留行号，区分边界、提示、模型回复和工具调用", () => {
  const models = eventModels(recordDetail.events);
  assert.deepEqual(models.map(e => e.kind), ["start", "system", "user", "assistant", "tool-result", "end"]);
  assert.equal(models[1].text, "默认隐藏的系统提示");
  assert.equal(models[1].collapsed, true);
  assert.equal(models[2].text, "请完成剧本");
  assert.equal(models[3].text, "先检查上游");
  assert.equal(models[4].line, 4);
  assert.equal(models[4].rejected, true);
  assert.match(models[4].text!, /场次缺少标题/);
  assert.equal(new Set(models.map(e => e.id)).size, models.length);
});
test("工具结果、上下文压缩及未知事件可追溯", () => {
  const models = eventModels([
    { line: 1, event: { type: "tool", name: "check", status: "succeeded" } },
    { line: 2, event: { type: "tool", name: "check", status: "cancelled" } },
    { line: 3, event: { type: "compaction", turn: 2, tokens_before: 300, tokens_after: 120 } },
    { line: 4, event: { type: "compaction_error", error: "压缩失败" } },
    { line: 5, event: { type: "future_event", payload: { keep: true } } },
  ]);
  assert.deepEqual(models.map(e => e.kind), ["tool-result", "tool-result", "other", "error", "other"]);
  assert.equal(models[0].rejected, false);
  assert.match(models[0].title, /成功/);
  assert.match(models[1].title, /已取消/);
  assert.deepEqual(models[4].value, { type: "future_event", payload: { keep: true } });
});
test("截断位置与三类坏行明确展示，原始事件不丢失", () => {
  const raw = { line: 10, event: { type: "future" }, truncations: [{ path: "/data/prompt", original_length: 20000, unit: "utf16" as const }] };
  const models = eventModels([raw, { line: 12, error: "invalid_json" }, { line: 13, error: "invalid_event" }, { line: 14, error: "line_too_large", original_bytes: 2000000 }]);
  assert.match(models[0].warnings[0], /\/data\/prompt.*20000/);
  assert.deepEqual(models[0].raw, raw);
  assert.deepEqual(models.slice(1).map(e => [e.line, e.kind]), [[12, "error"], [13, "error"], [14, "error"]]);
  assert.match(models[3].text!, /过大/);
});
test("运行摘要优先使用结束事件用量，缺失信息保持未知，截断与坏行可见", () => {
  const model = recordModel(recordDetail, recordSummary);
  assert.equal(model.model, "offline/model");
  assert.equal(model.tokens, 30); // 不重复累加消息与结束摘要
  assert.equal(model.input, 20);
  assert.equal(model.durationMs, 1234);
  const partial = recordModel({ ...recordDetail, truncated: true, events: [{ line: 1, error: "invalid_json" }] }, { ...recordSummary, scan_truncated: true });
  assert.equal(partial.model, null);
  assert.equal(partial.tokens, null);
  assert.equal(partial.warnings.length, 3);
  const empty = recordModel({ ...recordDetail, events: [] });
  assert.equal(empty.turns, null);
  assert.equal(empty.stopReason, null);
});
test("无结束摘要时累计消息词元，事件截断提示与零用量不混淆", () => {
  const partial = { ...recordDetail, events: [recordDetail.events[1], { line: 8, event: { type: "assistant", usage: { totalTokens: 0 } }, truncations: [{ path: "/message/content", original_length: 120, unit: "items" as const }] }] };
  assert.equal(recordModel(partial).tokens, 15);
  assert.match(recordModel(partial).warnings[0], /部分事件/);
  assert.equal(recordModel({ ...recordDetail, events: [trace(1, "run_end", { usage: { totalTokens: 0 } })] }).tokens, 0);
});
test("结束原因集中映射中文和语义色，缺失与未知原因不冒充成功", () => {
  assert.equal(stopReason("awaiting_review").label, "已交稿，等你审阅");
  assert.equal(stopReason("awaiting_review").shortLabel, "已交稿");
  assert.deepEqual(stopReason("waiting_for_user"), { label: "等你回答", shortLabel: "待回答", tone: "success" });
  assert.equal(stopReason("error").tone, "destructive");
  assert.equal(stopReason("error").shortLabel, "出错");
  assert.equal(stopReason(null).label, "尚无结束记录");
  assert.equal(stopReason(null).shortLabel, "未结束");
  for (const reason of ["future", "toString", "constructor", "__proto__"]) {
    assert.deepEqual(stopReason(reason), { label: "已停止", shortLabel: "已停止", tone: "muted" });
  }
});

test("工作区记录显示本轮提示、工具、结束原因和用量", () => {
  const record = {
    ...recordDetail,
    events: [
      { line: 1, event: { type: "run_start", at: "2026-12-06T10:00:00Z", model: "offline-script", prompt: "发想法", system_prompt: "系统提示" } },
      { line: 2, event: { type: "assistant", text: "交稿", usage: { totalTokens: 15 } } },
      { line: 3, event: { type: "tool", name: "write_file", status: "failed", detail: "需要补镜头" } },
      { line: 4, event: { type: "run_end", duration_ms: 52, turns: 2, stop_reason: "awaiting_review", usage: { totalTokens: 30 } } },
    ],
  };
  const model = recordModel(record);
  assert.equal(model.model, "offline-script");
  assert.equal(model.startedAt, "2026-12-06T10:00:00Z");
  assert.equal(model.tokens, 30);
  assert.equal(model.durationMs, 52);
  assert.equal(model.turns, 2);
  assert.equal(model.stopReason, "awaiting_review");
  const events = eventModels(record.events);
  assert.deepEqual(events.map(e => e.kind), ["start", "system", "user", "assistant", "tool-result", "end"]);
  assert.equal(events[4].rejected, true);
  assert.equal(events[4].text, "需要补镜头");
});

test("工作区结束原因均有简短中文状态", () => {
  const reasons = ["stop", "waiting_for_user", "awaiting_review", "aborted", "max_turns", "length", "error", "interrupted"] as const;
  for (const reason of reasons) {
    assert.ok(Object.hasOwn(STOP_REASONS, reason), reason);
    assert.match(stopReason(reason).label, /[\u3400-\u9fff]/);
    assert.ok(stopReason(reason).shortLabel.length <= 4, reason);
  }
});
