import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { buildRunTree, RUNS_FOLDER_ID } from "../src/features/workbench/lib/run-tree.js";
import { defaultExpandedIds, filterTree, flattenVisible } from "../src/features/workbench/lib/build-tree.js";
import { activeNodeId } from "../src/features/workbench/lib/tree-active.js";
import { TreeView } from "../src/features/workbench/components/TreeView.js";
import { runRecordsQuery } from "../src/features/runs/lib/queries.js";
import { RunRecordView } from "../src/features/runs/components/RunRecordView.js";
import { RunRecordsPreview } from "../src/features/workbench/components/RunRecordsPreview.js";
import { endpoints } from "../src/lib/api/index.js";
import { recordDetail, recordSummary } from "./run-record-fixtures.js";

const tree = () => [buildRunTree({ records: [recordSummary], truncated: false }, "", Date.parse("2026-11-04T03:02:00Z"))];
test("运行记录目录默认关闭，展开后出现真实记录 ID、相对时间、结束原因与错误点", () => {
  const nodes = tree();
  assert.equal(nodes[0].label, "运行记录");
  assert.deepEqual(defaultExpandedIds(nodes), []);
  assert.equal(flattenVisible(nodes, new Set()).length, 1);
  assert.equal(flattenVisible(nodes, new Set([RUNS_FOLDER_ID])).length, 2);
  assert.equal(nodes[0].children![0].label, "剧本 · 2分钟前");
  const active = { kind: "run-record" as const, id: "run-record:sdk-record", recordId: "sdk-record" };
  assert.equal(activeNodeId(nodes, active), active.id);
  assert.equal(filterTree(nodes, "已交稿").length, 1);
  assert.equal(filterTree(nodes, "different-web-id").length, 0);
  const html = renderToStaticMarkup(<TreeView nodes={nodes} expanded={new Set([RUNS_FOLDER_ID])} activeId={active.id} onExpandedChange={() => {}} onOpen={() => {}} onOpenRun={() => {}} />);
  for (const value of ["剧本 · 2分钟前", "剧本", "已交稿", "记录含错误", "bg-destructive", 'data-tree-id="run-record:sdk-record"', 'aria-selected="true"']) assert.ok(html.includes(value), value);
  assert.match(html, />已交稿</, "树行徽标应显示短状态词");
  assert.doesNotMatch(html, />已交稿，等你审阅</, "树行徽标不显示完整结束原因");
});
test("空目录与懒加载状态仍可展开；未知工序和时间不会伪造", () => {
  assert.equal(buildRunTree().expandable, true);
  assert.equal(buildRunTree({ records: [], truncated: false }).children![0].label, "暂无运行记录");
  const unknown = buildRunTree({ records: [{ ...recordSummary, stage: null, started_at: "bad" }], truncated: false });
  assert.equal(unknown.children![0].label, "工序未知 · 时间未知");
});
test("清单查询在目录关闭时不发请求，展开后加载且按项目隔离；详情直接使用清单 ID", async t => {
  const calls: { path: string; method?: string }[] = [];
  t.mock.method(globalThis, "fetch", async (path: string, init?: RequestInit) => {
    calls.push({ path, method: init?.method });
    return Response.json({ records: [recordSummary], truncated: false });
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const observer = new QueryObserver(client, runRecordsQuery("p1", false));
  let stop = () => {};
  try {
    const loaded = new Promise<void>(resolve => { stop = observer.subscribe(result => { if (result.isSuccess) resolve(); }); });
    assert.equal(calls.length, 0);
    observer.setOptions(runRecordsQuery("p1", true));
    await loaded;
    assert.deepEqual(calls, [{ path: "/api/projects/p1/run-records", method: "GET" }]);
    observer.setOptions(runRecordsQuery("p2", false));
    assert.equal(observer.getCurrentResult().data, undefined);
    assert.equal(calls.length, 1);
    await endpoints.runRecords.get("p/1", "sdk-record");
    assert.equal(calls.at(-1)?.path, "/api/projects/p%2F1/run-records/sdk-record");
    assert.equal(calls.at(-1)?.method, "GET");
    assert.ok(calls.every(call => !call.path.endsWith(".jsonl")));
  } finally { stop(); client.clear(); }
});
test("详情只读：摘要与错误可见，系统提示词和参数默认折叠，原始 JSON 可展开", () => {
  const html = renderToStaticMarkup(<RunRecordView record={recordDetail} summary={recordSummary} />);
  for (const value of ["offline/model", "已交稿", "30 个 token", "token 用量", "输入 token", "输出 token", "3", "系统提示词", "工具调用 · write_scene", "被拒绝", "场次缺少标题", "原始 JSON", 'data-slot="collapsible"', 'data-slot="scroll-area"']) assert.ok(html.includes(value), value);
  assert.ok(!html.includes("默认隐藏的系统提示"));
  assert.ok(!html.includes('&quot;scene&quot;'));
  assert.doesNotMatch(html, /重跑|要求修改|采用|textarea/);
  const broken = renderToStaticMarkup(<RunRecordView record={{ ...recordDetail, truncated: true, events: [{ line: 7, error: "invalid_json" }] }} summary={{ ...recordSummary, scan_truncated: true }} />);
  for (const value of ["运行记录已截断", "摘要扫描未覆盖完整文件", "第 7 行解析错误", 'data-slot="alert"']) assert.ok(broken.includes(value), value);
});

test("设计预览使用实际运行记录目录与标签组件，初始折叠且不访问 API", t => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => { calls++; return Response.json({}); });
  const html = renderToStaticMarkup(<RunRecordsPreview />);
  assert.match(html, /运行记录/);
  assert.match(html, /展开「运行记录」/);
  assert.match(html, /aria-expanded="false"/);
  assert.equal(calls, 0);
});
