import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { WorkspaceProject } from "../../src/server/protocol.js";
import { TooltipProvider } from "../src/components/ui/tooltip.js";
import { LeftRailHeader, LeftRailSettings } from "../src/app/LeftRail.js";
import { ShellLayoutContext, type ShellLayoutApi } from "../src/app/shell-layout.js";
import { ProjectRow } from "../src/features/sessions/components/ProjectRow.js";
import { SessionList } from "../src/features/sessions/components/SessionList.js";
import { collapsedRailProjects, groupProjectsByTime, projectMonogram } from "../src/features/sessions/lib/project-groups.js";

const now = new Date(2026, 11, 6, 12).getTime();

const project = (id: string, deltaMs = 0): WorkspaceProject => {
  const ts = new Date(now - deltaMs).toISOString();
  return {
    id,
    title: id,
    created_at: ts,
    updated_at: ts,
    active_run: null,
    attention: null,
  };
};

const list = (selectedId = "one", searchQuery = "") =>
  renderToStaticMarkup(
    <TooltipProvider>
      <SessionList
        projects={[project("one"), project("two")]}
        selectedId={selectedId}
        searchQuery={searchQuery}
        onSelect={() => {}}
        onCreate={() => {}}
        onRename={async () => {}}
        onDelete={async () => {}}
      />
    </TooltipProvider>,
  );

test("选中行带阴影底与左标识，搜索过滤空态正确呈现", () => {
  const html = list();
  assert.match(html, /aria-current="page"/);
  assert.match(html, /shadow-session-active/);
  assert.match(html, /aria-label="项目操作：one"/);
  assert.doesNotMatch(list("one", "two"), /aria-current="page"/);
  assert.match(list("one", "missing-query"), /没有匹配的项目/);
});

test("运行中指示可替换，插槽保留运行中语义并只渲染一次", () => {
  const running = {
    ...project("running"),
    active_run: { id: "run-1", started_at: new Date(now).toISOString(), status: "running" as const },
  };
  const html = renderToStaticMarkup(
    <TooltipProvider>
      <ul>
        <ProjectRow
          project={running}
          selected
          onSelect={() => {}}
          runningIndicator={<span data-custom-indicator="true" />}
        />
      </ul>
    </TooltipProvider>,
  );
  assert.equal((html.match(/aria-label="运行中"/g) ?? []).length, 1);
  assert.equal((html.match(/data-custom-indicator="true"/g) ?? []).length, 1);
  assert.doesNotMatch(html, /animate-spin/);
});

test("默认运行指示为 12px AgentOrb，空闲项目不渲染运行或待处理标记", () => {
  const running = {
    ...project("running"),
    active_run: { id: "run-1", started_at: new Date(now).toISOString(), status: "running" as const },
  };
  const html = renderToStaticMarkup(
    <TooltipProvider>
      <ul>
        <ProjectRow project={running} selected={false} onSelect={() => {}} />
      </ul>
    </TooltipProvider>,
  );
  assert.equal((html.match(/aria-label="运行中"/g) ?? []).length, 1);
  assert.match(html, /data-size="12px"/);
  assert.match(html, /width="12"/);
  const idle = renderToStaticMarkup(
    <TooltipProvider>
      <ul>
        <ProjectRow
          project={project("idle")}
          selected={false}
          onSelect={() => {}}
          runningIndicator={<span data-custom-indicator="true" />}
        />
      </ul>
    </TooltipProvider>,
  );
  assert.doesNotMatch(idle, /运行中|待处理|data-custom-indicator|data-size="12px"/);
});

test("品牌与底部设置均 44px，图标按钮同为 28px", () => {
  for (const node of [<LeftRailHeader onToggleCollapse={() => {}} />, <LeftRailSettings />]) {
    const html = renderToStaticMarkup(<TooltipProvider>{node}</TooltipProvider>);
    assert.match(html, /class="[^"]*h-11[^"]*px-panel/);
    for (const button of html.matchAll(/<button[^>]+>/g)) assert.match(button[0], /size-7/);
  }
});

test("固定时刻按今天、近七天和更早分组", () => {
  const entries = [project("today"), project("week", 2 * 86_400_000), project("older", 14 * 86_400_000)];
  assert.deepEqual(groupProjectsByTime(entries, now).map(group => [group.label, group.projects[0].id]), [
    ["今天", "today"], ["近 7 天", "week"], ["更早", "older"],
  ]);
});

test("服务端标记使未打开的项目显示待处理", () => {
  const todayProj = { ...project("today", 1000 * 60 * 30), title: "今日项目" };
  const weekProj = { ...project("week", 1000 * 60 * 60 * 48), title: "近七天项目", attention: "question" as const };
  const olderProj = { ...project("older", 1000 * 60 * 60 * 24 * 14), title: "更早项目" };
  const html = renderToStaticMarkup(
    <TooltipProvider>
      <SessionList
        projects={[todayProj, weekProj, olderProj]}
        selectedId="today"
        onSelect={() => {}}
        onCreate={() => {}}
      />
    </TooltipProvider>,
  );
  assert.match(html, /aria-label="待处理"/);
});

test("窄栏仅显示当前项目与最近 5 个项目", () => {
  const projects = Array.from({ length: 8 }, (_, idx) => ({
    ...project(`p${idx + 1}`, idx * 60_000),
    title: `项目${idx + 1}`,
    attention: idx === 1 ? "delivery" as const : null,
  }));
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
  assert.match(html, /aria-label="待处理"/);
  assert.match(html, /shadow-session-active/);
});

test("收起左栏项目图标单字跳过前导“一+量词”与标点，提升辨识度", () => {
  assert.equal(projectMonogram("一个修表匠发现通往过去的车票"), "修");
  assert.equal(projectMonogram("《旧时刻表》"), "旧");
  assert.equal(projectMonogram("alpha"), "A");
  assert.equal(projectMonogram("一"), "一");
  assert.equal(projectMonogram(""), "项");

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
  const projects = [{ ...project("watchmaker"), title: "一个修表匠发现通往过去的车票" }];
  const html = renderToStaticMarkup(
    <TooltipProvider>
      <ShellLayoutContext.Provider value={shellApi}>
        <SessionList projects={projects} selectedId="watchmaker" onSelect={() => {}} onCreate={() => {}} />
      </ShellLayoutContext.Provider>
    </TooltipProvider>,
  );
  assert.match(html, />修</);
  assert.doesNotMatch(html, />一</);
});
