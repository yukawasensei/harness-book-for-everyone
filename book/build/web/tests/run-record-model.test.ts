import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import ts from "typescript";
import { eventModels } from "../src/features/runs/lib/event-model.js";
import { recordModel } from "../src/features/runs/lib/record-model.js";
import { stopReason, STOP_REASONS } from "../src/features/runs/lib/stop-reason.js";
import { currentRunDisplay, runSummary } from "../src/features/artifacts/lib/presentation.js";
import { buildRunTree, runSearchText } from "../src/features/workbench/lib/run-tree.js";
import { recordDetail, recordSummary, custom } from "./run-record-fixtures.js";

test("事件按文件顺序保留行号，区分边界、提示、模型回复和工具调用", () => {
  const models = eventModels(recordDetail.events);
  assert.deepEqual(models.map(e => e.kind), ["start", "system", "user", "assistant", "tool-call", "tool-result", "end"]);
  assert.equal(models[1].text, "默认隐藏的系统提示");
  assert.equal(models[1].collapsed, true);
  assert.equal(models[2].text, "请完成剧本");
  assert.equal(models[3].text, "先检查上游");
  assert.deepEqual(models[4].value, { scene: "S01" });
  assert.equal(models[4].collapsed, true);
  assert.equal(models[5].line, 4);
  assert.equal(models[5].rejected, true);
  assert.match(models[5].text!, /场次缺少标题/);
  assert.equal(new Set(models.map(e => e.id)).size, models.length);
});
test("支持各角色、多个调用、成功工具结果、非文本与未知事件", () => {
  const models = eventModels([
    { line: 1, event: { type: "message", message: { role: "system", content: "系统" } } },
    { line: 2, event: { type: "message", message: { role: "user", content: [{ type: "text", text: "用户" }] } } },
    { line: 3, event: { type: "message", message: { role: "assistant", content: [{ type: "toolCall", name: "read_upstream" }, { type: "toolCall", name: "validate" }] } } },
    { line: 4, event: { type: "message", message: { role: "toolResult", toolName: "validate", isError: false, content: [{ type: "text", text: "通过" }] } } },
    { line: 5, event: { type: "future_event", payload: { keep: true } } },
    { line: 6, event: { type: "message", message: { role: "assistant", content: [{ type: "image" }] } } },
  ]);
  assert.deepEqual(models.map(e => e.kind), ["system", "user", "tool-call", "tool-call", "tool-result", "other", "other"]);
  assert.equal(models[4].rejected, false);
  assert.match(models[4].title, /成功/);
  assert.deepEqual(models[5].value, { type: "future_event", payload: { keep: true } });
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
  assert.equal(model.stage, "script");
  assert.equal(model.tokens, 30); // 不重复累加消息与结束摘要
  assert.equal(model.input, 20);
  assert.equal(model.durationMs, 1234);
  const partial = recordModel({ ...recordDetail, truncated: true, events: [{ line: 1, error: "invalid_json" }] }, { ...recordSummary, scan_truncated: true });
  assert.equal(partial.model, null);
  assert.equal(partial.tokens, null);
  assert.equal(partial.warnings.length, 3);
  const empty = recordModel({ ...recordDetail, events: [] });
  assert.equal(empty.stage, null);
  assert.equal(empty.turns, null);
  assert.equal(empty.stopReason, null);
});
test("无结束摘要时累计消息词元，事件截断提示与零用量不混淆", () => {
  const partial = { ...recordDetail, events: [recordDetail.events[1], { line: 8, event: { type: "message", message: { role: "assistant", usage: { totalTokens: 0 } } }, truncations: [{ path: "/message/content", original_length: 120, unit: "items" as const }] }] };
  assert.equal(recordModel(partial).tokens, 15);
  assert.match(recordModel(partial).warnings[0], /部分事件/);
  assert.equal(recordModel({ ...recordDetail, events: [custom(1, "stage_run_end", { usage: { totalTokens: 0 } })] }).tokens, 0);
});
test("结束原因集中映射中文和语义色，缺失与未知原因不冒充成功", () => {
  assert.equal(stopReason("draft_written").label, "已交稿，等你审阅");
  assert.equal(stopReason("draft_written").shortLabel, "已交稿");
  assert.deepEqual(stopReason("directions_proposed"), { label: "等你选方向", shortLabel: "待选方向", tone: "success" });
  assert.equal(stopReason("model_error").tone, "destructive");
  assert.equal(stopReason("model_error").shortLabel, "出错");
  assert.equal(stopReason(null).label, "尚无结束记录");
  assert.equal(stopReason(null).shortLabel, "未结束");
  for (const reason of ["future", "toString", "constructor", "__proto__"]) {
    assert.deepEqual(stopReason(reason), { label: "已停止", shortLabel: "已停止", tone: "muted" });
  }
});

test("src 中定义的每个结束原因都有白话标签，新增原因不能漏配", () => {
  const root = new URL("../../src/", import.meta.url);
  const reasons = new Set<string>();
  const names = new Set(["stop_reason", "stopReason", "successReason", "emptyReason"]);
  const collect = (value: ts.Expression): void => {
    if (ts.isStringLiteral(value)) reasons.add(value.text);
    else if (ts.isConditionalExpression(value)) { collect(value.whenTrue); collect(value.whenFalse); }
    else if (ts.isBinaryExpression(value) && value.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) {
      collect(value.left); collect(value.right);
    }
  };
  for (const file of readdirSync(root, { recursive: true, encoding: "utf8" }).filter(file => file.endsWith(".ts") && !file.endsWith(".test.ts"))) {
    const source = ts.createSourceFile(file, readFileSync(new URL(file, root), "utf8"), ts.ScriptTarget.Latest, true);
    const visit = (node: ts.Node): void => {
      if ((ts.isVariableDeclaration(node) || ts.isPropertyAssignment(node)) && node.initializer && names.has(node.name.getText(source))) collect(node.initializer);
      if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
        const name = ts.isPropertyAccessExpression(node.left) ? node.left.name.text : node.left.getText(source);
        if (names.has(name)) collect(node.right);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  for (const reason of ["directions_proposed", "brief_suggested", "diagnosis_submitted", "interrupted", "timeout"]) assert.ok(reasons.has(reason), reason);
  for (const reason of reasons) {
    assert.ok(Object.hasOwn(STOP_REASONS, reason), `缺少结束原因标签：${reason}`);
    assert.match(stopReason(reason).label, /[\u3400-\u9fff]/);
    assert.match(stopReason(reason).shortLabel, /[\u3400-\u9fff]/);
    assert.ok(stopReason(reason).shortLabel.length <= 4, `短词过长：${reason}`);
    assert.notEqual(stopReason(reason).label, "已停止", reason);
  }
});

test("正常停靠正确显示，运行记录支持白话搜索，未知结束码不露给读者", () => {
  const run = { id: "run", stage: "story" as const, started_at: recordSummary.started_at, abort_requested: false, stop_reason: "directions_proposed", errors: [] as string[] };
  for (const reason of ["directions_proposed", "brief_suggested", "diagnosis_submitted", "completed", "stop"]) {
    assert.deepEqual(runSummary({ ...run, stop_reason: reason }), { text: stopReason(reason).label, failed: false });
  }
  assert.equal(currentRunDisplay(null, run)?.failed, false);
  assert.equal(currentRunDisplay(null, run)?.text, "等你选方向");
  for (const reason of ["no_draft", "max_turns", "runtime_error", "no_diagnosis", "no_brief_suggestion"]) {
    assert.deepEqual(runSummary({ ...run, stop_reason: reason }), { text: stopReason(reason).label, failed: true });
  }
  assert.deepEqual(runSummary({ ...run, stop_reason: "future" }), { text: "已停止", failed: true });
  assert.deepEqual(runSummary({ ...run, stop_reason: "aborted" }), { text: "运行已中断", failed: false });
  assert.deepEqual(runSummary({ ...run, stop_reason: "model_error" }), { text: "模型请求失败", failed: true });
  assert.deepEqual(runSummary({ ...run, stop_reason: "draft_written" }), { text: "草稿已保存，待审阅", failed: false });
  assert.deepEqual(runSummary({ ...run, stop_reason: "draft_written", errors: ["格式检查未通过"] }), { text: "草稿已保存，待审阅；过程中被校验拒绝 1 次", failed: false });
  const tree = buildRunTree({ records: [{ ...recordSummary, stop_reason: run.stop_reason }], truncated: false });
  assert.match(runSearchText(tree.children![0]), /等你选方向/);
  assert.doesNotMatch(runSearchText(tree.children![0]), /directions_proposed|未知结束原因/);
});
