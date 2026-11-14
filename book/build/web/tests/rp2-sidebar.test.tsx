import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { TooltipProvider } from "../src/components/ui/tooltip.js";
import { LeftRailHeader, LeftRailSettings } from "../src/app/LeftRail.js";
import { ShellLayoutContext, type ShellLayoutApi } from "../src/app/shell-layout.js";
import { ProjectThreadGroup } from "../src/features/sessions/components/ProjectThreadGroup.js";
import { SessionList } from "../src/features/sessions/components/SessionList.js";
import { collapsedRailProjects } from "../src/features/sessions/lib/thread-list.js";
import { initialWorkflow } from "../../src/workflow/index.js";
import type { ProjectDetail } from "../../src/server/protocol.js";

const project = (id: string): ProjectDetail => ({
  id, title: id, format_version: 2, stages: initialWorkflow(), updated_at: "2026-11-12T00:00:00Z",
  running: null, last_run: null, run_blocked_reasons: { story: null, script: null, bible: null, board: null },
});
const list = (selectedId = "one", searchQuery = "") => renderToStaticMarkup(
  <TooltipProvider>
    <SessionList projects={[project("one"), project("two")]} selectedId={selectedId}
      searchQuery={searchQuery} onSelect={() => {}} onCreate={() => {}} />
  </TooltipProvider>,
);

test("RP2：选中行只有一个共享底块，行自身不叠加选中背景", () => {
  const html = list();
  assert.equal((html.match(/data-project-highlight="true"/g) ?? []).length, 1);
  assert.match(html, /data-highlight-project="one"/);
  assert.match(html, /aria-current="page"/);
  const buttons = [...html.matchAll(/<button[^>]+>/g)].map(match => match[0]);
  assert.equal(buttons.length, 2);
  for (const button of buttons) {
    assert.match(button, /min-h-list-row/);
    assert.match(button, /px-2/);
    assert.match(button, /rounded-md/);
    assert.doesNotMatch(button, /\bbg-accent\b/);
  }
});

test("RP2：搜索隐藏选中项或没有选中项时不留下错误底块", () => {
  assert.doesNotMatch(list("one", "two"), /data-project-highlight/);
  assert.doesNotMatch(list("missing"), /data-project-highlight/);
});

test("RP2：运行中指示可替换，插槽保留运行中语义并只渲染一次", () => {
  const running = project("running");
  running.running = { id: "run", stage: "story", started_at: running.updated_at, abort_requested: false };
  const html = renderToStaticMarkup(
    <TooltipProvider>
      <ProjectThreadGroup project={running} selected onSelect={() => {}}
        runningIndicator={<span data-custom-indicator="true" />} />
    </TooltipProvider>,
  );
  assert.equal((html.match(/aria-label="运行中"/g) ?? []).length, 1);
  assert.equal((html.match(/data-custom-indicator="true"/g) ?? []).length, 1);
  assert.doesNotMatch(html, /animate-spin/);
});

test("RP2：默认运行指示为 12px AgentOrb，aria 不重复，空闲项目不渲染插槽", () => {
  const running = project("running");
  running.running = { id: "run", stage: "story", started_at: running.updated_at, abort_requested: false };
  const html = renderToStaticMarkup(
    <TooltipProvider><ProjectThreadGroup project={running} selected={false} onSelect={() => {}} /></TooltipProvider>,
  );
  assert.equal((html.match(/aria-label="运行中"/g) ?? []).length, 1);
  assert.match(html, /data-size="12px"/);
  assert.match(html, /width="12"/);
  assert.doesNotMatch(html, /animate-spin/);
  assert.doesNotMatch(html, /role="status"/);
  const idle = renderToStaticMarkup(
    <TooltipProvider>
      <ProjectThreadGroup project={project("idle")} selected={false}
        onSelect={() => {}} runningIndicator={<span data-custom-indicator="true" />} />
    </TooltipProvider>,
  );
  assert.doesNotMatch(idle, /运行中|data-custom-indicator|data-size="12px"/);
});

test("RP2：SessionList 运行中项目渲染 AgentOrb 且 aria 只报一次", () => {
  const running = project("running");
  running.running = { id: "run", stage: "story", started_at: running.updated_at, abort_requested: false };
  const html = renderToStaticMarkup(
    <TooltipProvider>
      <SessionList projects={[running]} selectedId="running" onSelect={() => {}} onCreate={() => {}} />
    </TooltipProvider>,
  );
  assert.match(html, /data-size="12px"/);
  assert.equal((html.match(/aria-label="运行中"/g) ?? []).length, 1);
});

test("RP2：品牌与底部设置均 44px，图标按钮同为 28px（含左栏顶部收起按钮）", () => {
  for (const node of [<LeftRailHeader onToggleCollapse={() => {}} />, <LeftRailSettings />]) {
    const html = renderToStaticMarkup(<TooltipProvider>{node}</TooltipProvider>);
    assert.match(html, /class="[^"]*h-11[^"]*px-panel/);
    for (const button of html.matchAll(/<button[^>]+>/g)) assert.match(button[0], /size-7/);
  }
  const headerWithToggle = renderToStaticMarkup(
    <TooltipProvider><LeftRailHeader onToggleCollapse={() => {}} /></TooltipProvider>,
  );
  assert.match(headerWithToggle, /aria-label="收起项目栏"/);
});

test("R3/M1/L1：展开后按 今天 / 本周 / 更早 分组，常态只保留待办小圆点、状态词移入提示且待选方向显示待选择", () => {
  const now = Date.now();
  const iso = (deltaMs: number) => new Date(now - deltaMs).toISOString();
  const todayProj = { ...project("today"), title: "今日项目", updated_at: iso(1000 * 60 * 30) };
  todayProj.stages.story.status = "pending_review";
  const dirProj = {
    ...project("dir"),
    title: "待选方向项目",
    updated_at: iso(1000 * 60 * 40),
    directions: { current_version: 1, versions: [1], selection: null },
  };
  const weekProj = { ...project("week"), title: "本周项目", updated_at: iso(1000 * 60 * 60 * 48) };
  const olderProj = { ...project("older"), title: "更早项目", updated_at: iso(1000 * 60 * 60 * 24 * 14) };
  const html = renderToStaticMarkup(
    <TooltipProvider>
      <SessionList projects={[todayProj, dirProj, weekProj, olderProj]} selectedId="today" onSelect={() => {}} onCreate={() => {}} />
    </TooltipProvider>,
  );
  assert.match(html, />今天</);
  assert.match(html, />本周</);
  assert.match(html, />更早</);
  assert.match(html, /bg-primary\/12/);
  assert.match(html, /text-primary/);
  assert.match(html, /aria-label="待你审阅"[^>]*title="待审阅"/);
  assert.match(html, /aria-label="待你选择方向"[^>]*title="待选择"/);
  assert.doesNotMatch(html, /<span[^>]*text-xs[^>]*>待审阅</);
  assert.doesNotMatch(html, /<span[^>]*text-xs[^>]*>待选择</);
});

test("VR-V-03：窄栏当前项目用浅重点色底+细描边，且仅显示当前项目与最近 5 个项目", () => {
  const now = Date.now();
  const projects = Array.from({ length: 8 }, (_, idx) => ({
    ...project(`p${idx + 1}`),
    title: `项目${idx + 1}`,
    updated_at: new Date(now - idx * 60000).toISOString(),
  }));
  // 当前选中第 8 个（较旧），窄栏应包含 p8 + 最近 5 个 (p1..p5)，共 6 个
  const sliced = collapsedRailProjects(projects, "p8", 5);
  assert.deepEqual(sliced.map(p => p.id), ["p8", "p1", "p2", "p3", "p4", "p5"]);

  const shellApi: ShellLayoutApi = {
    sessionsCollapsed: true,
    workbenchCollapsed: false,
    collapseSessions() {},
    expandSessions() {},
    toggleSessions() {},
    collapseWorkbench() {},
    expandWorkbench() {},
    toggleWorkbench() {},
  };
  const html = renderToStaticMarkup(
    <TooltipProvider>
      <ShellLayoutContext.Provider value={shellApi}>
        <SessionList projects={projects} selectedId="p8" onSelect={() => {}} onCreate={() => {}} />
      </ShellLayoutContext.Provider>
    </TooltipProvider>,
  );
  assert.equal((html.match(/data-project-item="true"/g) ?? []).length, 6);
  assert.match(html, /border-primary\/35 bg-primary\/12 text-primary/);
  assert.doesNotMatch(html, /bg-primary text-primary-foreground/);
});
