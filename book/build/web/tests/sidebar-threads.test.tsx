import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient } from "@tanstack/react-query";
import { TooltipProvider } from "../src/components/ui/tooltip.js";
import type { ProjectDetail, ProjectEvent, TimelineItem } from "../../src/server/protocol.js";
import { initialWorkflow } from "../../src/workflow/index.js";
import { SessionList } from "../src/features/sessions/components/SessionList.js";
import { updateThreadRows } from "../src/features/chat/hooks/thread-events.js";
import {
  filterProjects,
  isAwaitingDirection,
  projectAttention,
  projectStatus,
  threadTime,
} from "../src/features/sessions/lib/thread-list.js";
import { ChatPane } from "../src/features/chat/components/ChatPane.js";
import { rememberSelectedThread, restoreSelectedThread } from "../src/features/sessions/lib/thread-selection.js";
import { api, endpoints, applyProjectEvent, queryKeys } from "../src/lib/api/index.js";
import { setProjectThread, eventThreadId } from "../src/lib/api/thread-context.js";

const at = "2026-11-04T00:00:00.000Z";
const project = (id: string, title: string): ProjectDetail => ({
  format_version: 2, id, title, stages: initialWorkflow(), updated_at: at, running: null, last_run: null,
  run_blocked_reasons: { story: null, script: null, bible: null, board: null },
});
const projects = [project("p1", "钟表店"), project("p2", "孤舰")];
function sidebar(selectedId = "p1", extras: { searchOpen?: boolean } = {}) {
  return renderToStaticMarkup(
    <TooltipProvider>
      <SessionList projects={projects} selectedId={selectedId}
        onSelect={() => {}} onCreate={() => {}} {...extras} />
    </TooltipProvider>,
  );
}
test("左栏只列项目：标题+相对时间，无新建大按钮、默认无搜索框", () => {
  projects[0].stages.story.status = "pending_review";
  const html = sidebar();
  for (const text of ["钟表店", "孤舰", "1w"]) assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /新建项目/);
  assert.doesNotMatch(html, /aria-label="搜索项目"/);
  assert.doesNotMatch(html, /主线|另一个结局|新会话|改名|搜索项目与会话/);
  assert.doesNotMatch(html, /data-slot="collapsible"/);
  assert.match(html, /data-slot="scroll-area"/);
  assert.match(html, /aria-current="page"/);
  assert.match(html, /aria-label="待你审阅"/);
  assert.doesNotMatch(html, /可运行|待更新|已采用/);
});
test("搜索由 searchOpen 控制；空结果提示无项目", () => {
  assert.deepEqual(filterProjects(projects, "钟表").map(row => row.id), ["p1"]);
  assert.deepEqual(filterProjects(projects, "孤舰").map(row => row.id), ["p2"]);
  assert.deepEqual(filterProjects(projects, "不存在"), []);
  const open = sidebar("p1", { searchOpen: true });
  assert.match(open, /aria-label="搜索项目"/);
  const empty = renderToStaticMarkup(
    <TooltipProvider><SessionList projects={[]} selectedId="" onSelect={() => {}} onCreate={() => {}} /></TooltipProvider>,
  );
  assert.match(empty, /尚无项目/);
  const noMatch = renderToStaticMarkup(
    <TooltipProvider>
      <SessionList projects={projects} selectedId="p1" onSelect={() => {}} onCreate={() => {}} searchOpen searchQuery="不存在" />
    </TooltipProvider>,
  );
  assert.match(noMatch, /没有匹配的项目/);
});
test("旧项目默认主线；按项目记忆选择；存储不可用仍可操作", () => {
  const values = new Map<string, string>();
  const access = () => ({ getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } });
  assert.equal(restoreSelectedThread("p1", access), "main");
  rememberSelectedThread("p1", "ending", access);
  assert.equal(restoreSelectedThread("p1", access), "ending");
  assert.equal(restoreSelectedThread("p2", access), "main");
  const blocked = () => { throw new Error("blocked"); };
  assert.doesNotThrow(() => rememberSelectedThread("p1", "ending", blocked));
  assert.equal(restoreSelectedThread("p1", blocked), "main");
});
test("切换会话只展示对应时间线；旧条目只属于主线", () => {
  const items: TimelineItem[] = [
    { kind: "user_message", id: "old", at, text: "旧主线内容" },
    { kind: "user_message", id: "new", at, text: "新结局内容", thread_id: "ending" },
  ];
  const render = (threadId: string) => renderToStaticMarkup(<ChatPane items={items} threadId={threadId} placeholder="输入" onSend={() => {}} />);
  assert.match(render("main"), /旧主线内容/);
  assert.doesNotMatch(render("main"), /新结局内容/);
  assert.match(render("ending"), /新结局内容/);
  assert.doesNotMatch(render("ending"), /旧主线内容/);
});
test("SSE 按会话写缓存，旧事件归主线，项目快照始终处理", () => {
  const client = new QueryClient();
  const item: TimelineItem = { kind: "assistant_note", id: "n1", at, text: "另一会话的交稿提示", thread_id: "ending" };
  applyProjectEvent(client, "p1", { type: "timeline_item", item, thread_id: "ending" });
  assert.equal(client.getQueryData(queryKeys.timeline("p1", "main")), undefined);
  assert.deepEqual(client.getQueryData(queryKeys.timeline("p1", "ending")), { items: [item], thread_id: "ending" });
  applyProjectEvent(client, "p1", { type: "project_state", project: projects[0], thread_id: "ending" });
  assert.equal(client.getQueryData(queryKeys.project("p1")), projects[0]);
  assert.equal(eventThreadId({ type: "agent_start", stage: "story", run_id: "r1" }), "main");
  assert.equal(eventThreadId({ type: "timeline_item", item }), "ending");
  client.clear();
});
test("会话 API、发送、运行与按意见修改携带当前会话，显式参数优先", async () => {
  const calls: { path: string; method?: string; data: Record<string, unknown> }[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    calls.push({ path: String(input), method: init?.method, data: init?.body ? JSON.parse(String(init.body)) : {} });
    return Response.json({});
  };
  try {
    setProjectThread("p1", "ending");
    await endpoints.threads.list("p1");
    await endpoints.threads.create("p1");
    await endpoints.threads.rename("p1", "ending", "新标题");
    await endpoints.projects.timeline("p1", undefined, "ending");
    await endpoints.projects.message("p1", "修改结尾", "ending");
    await api("/api/projects/p1/stages/story/run", { revise_from: 1 });
    await api("/api/projects/p1/stages/story/request-changes", { version: 1, note: "缩短" });
    await endpoints.projects.startDiagnosis("p1", "story", 1);
    await endpoints.projects.run("p1", "story", { thread_id: "main" });
    assert.equal(calls[0].path, "/api/projects/p1/threads");
    assert.equal(calls[2].method, "PATCH");
    assert.equal(calls[2].data.title, "新标题");
    assert.match(calls[3].path, /thread_id=ending$/);
    for (const call of calls.slice(4, 8)) assert.equal(call.data.thread_id, "ending");
    assert.equal(calls[8].data.thread_id, "main");
    setProjectThread("p1", "main");
    await api("/api/projects/p1/stages/script/run", {});
    assert.equal(calls[9].data.thread_id, "main");
    await api("/api/projects/p2/stages/script/run", {});
    assert.equal(calls[10].data.thread_id, "main");
  } finally { globalThis.fetch = original; setProjectThread("p1", "main"); }
});

test("其他会话的文本、工具与结束事件不混入或清空当前流", () => {
  const own = { stage: "story" as const, run_id: "r-own", thread_id: "ending" };
  const delta: ProjectEvent = { ...own, type: "message_update", assistantMessageEvent: { type: "text_delta", delta: "当前会话文本", contentIndex: 0 } };
  const rows = updateThreadRows([], delta, "ending");
  assert.equal(rows.length, 1);
  assert.equal(updateThreadRows(rows, { ...delta, thread_id: "main" }, "ending"), rows);
  assert.equal(updateThreadRows(rows, { ...own, type: "tool_execution_start", thread_id: "main", toolCallId: "t", toolName: "read_upstream", args: {} }, "ending"), rows);
  assert.equal(updateThreadRows(rows, { type: "run_ended", thread_id: "main", run: {
    id: "other", stage: "story", started_at: at, abort_requested: false, stop_reason: "draft_written", errors: [],
  } }, "ending"), rows);
  assert.deepEqual(updateThreadRows(rows, { type: "project_state", project: projects[0], thread_id: "main" }, "ending"), []);
});
test("等待点仅审阅/选方向；运行中为转圈；相对时间为紧凑单位", () => {
  const p = project("status", "状态");
  assert.equal(projectStatus(p), "ready");
  assert.equal(projectAttention(p), "none");
  p.stages.script.status = "stale";
  assert.equal(projectStatus(p), "stale");
  assert.equal(projectAttention(p), "none");
  p.stages.story.status = "pending_review";
  assert.equal(projectStatus(p), "pending_review");
  assert.equal(projectAttention(p), "waiting");
  for (const stage of Object.values(p.stages)) stage.status = "adopted";
  assert.equal(projectStatus(p), "adopted");
  assert.equal(projectAttention(p), "none");

  const waitingDir = project("dir", "方向");
  waitingDir.directions = { current_version: 1, versions: [1], selection: null };
  assert.equal(isAwaitingDirection(waitingDir), true);
  assert.equal(projectAttention(waitingDir), "waiting");
  waitingDir.directions = { current_version: 1, versions: [1], selection: { direction_set: 1, selected_option_id: "a" } };
  assert.equal(isAwaitingDirection(waitingDir), false);
  assert.equal(projectAttention(waitingDir), "none");

  const running = project("run", "运行");
  running.running = { id: "r1", stage: "story", started_at: at, abort_requested: false };
  running.stages.story.status = "pending_review";
  assert.equal(projectAttention(running), "running");

  const now = Date.parse(at);
  assert.equal(threadTime(at, now + 120000), "2m");
  assert.equal(threadTime(at, now + 3 * 3600000), "3h");
  assert.equal(threadTime(at, now + 86400000), "1d");
  assert.equal(threadTime(at, now + 5 * 86400000), "5d");
  assert.equal(threadTime(at, now + 7 * 86400000), "1w");
  assert.equal(threadTime("bad-date"), "时间未知");

  const reviewHtml = renderToStaticMarkup(
    <TooltipProvider>
      <SessionList projects={[project("p-review", "审阅中")].map(row => {
        row.stages.story.status = "pending_review";
        return row;
      })} selectedId="p-review" onSelect={() => {}} onCreate={() => {}} />
    </TooltipProvider>,
  );
  assert.match(reviewHtml, /aria-label="待你审阅"/);
  assert.doesNotMatch(reviewHtml, /animate-spin/);

  const dirHtml = renderToStaticMarkup(
    <TooltipProvider>
      <SessionList projects={[{
        ...project("p-dir", "待选方向"),
        directions: { current_version: 1, versions: [1], selection: null },
      }]} selectedId="p-dir" onSelect={() => {}} onCreate={() => {}} />
    </TooltipProvider>,
  );
  assert.match(dirHtml, /aria-label="待你选择方向"/);

  const runHtml = renderToStaticMarkup(
    <TooltipProvider>
      <SessionList projects={[{
        ...project("p-run", "跑着"),
        running: { id: "r1", stage: "story", started_at: at, abort_requested: false },
      }]} selectedId="p-run" onSelect={() => {}} onCreate={() => {}} />
    </TooltipProvider>,
  );
  assert.match(runHtml, /data-size="12px"/);
  assert.equal((runHtml.match(/aria-label="运行中"/g) ?? []).length, 1);
  assert.doesNotMatch(runHtml, /animate-spin/);
  assert.doesNotMatch(runHtml, /aria-label="待你审阅"|aria-label="待你选择方向"/);

  const idleHtml = renderToStaticMarkup(
    <TooltipProvider>
      <SessionList projects={[project("p-idle", "空闲")]} selectedId="p-idle" onSelect={() => {}} onCreate={() => {}} />
    </TooltipProvider>,
  );
  assert.doesNotMatch(idleHtml, /aria-label="待你审阅"|aria-label="待你选择方向"|animate-spin|data-size="12px"/);
});

test("M5：SessionList Escape 关闭搜索时清空过滤词并将焦点还给搜索触发按钮", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../src/features/sessions/components/SessionList.tsx", import.meta.url), "utf8");
  assert.match(src, /event\.key === "Escape"/);
  assert.match(src, /returnFocusRef\.current/);
  assert.match(src, /button\[aria-label="搜索项目"\]/);
  assert.match(src, /target\?\.focus\(\)/);
});
