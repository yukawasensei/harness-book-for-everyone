import assert from "node:assert/strict";
import { test } from "node:test";
import type { ProjectDetail } from "../../src/server/protocol.js";
import type { StageState } from "../../src/workflow/index.js";
import { sample } from "../../src/testing/fixtures.js";
import {
  buildTree,
  filterTree,
  flattenVisible,
  locationShort,
  viewingVersion,
  type TreeNode,
} from "../src/features/workbench/lib/build-tree.js";
import { loadExpandedIds } from "../src/features/workbench/lib/tree-expand.js";

function emptyStage(): StageState {
  return { status: "ready", versions: [], adopted_version: null };
}

function projectWith(stages: Partial<ProjectDetail["stages"]>): ProjectDetail {
  const base = {
    story: emptyStage(),
    script: emptyStage(),
    bible: emptyStage(),
    board: emptyStage(),
  };
  return {
    format_version: 2,
    id: "p1",
    title: "测试",
    stages: { ...base, ...stages },
    updated_at: "2026-01-01T00:00:00.000Z",
    running: null,
    last_run: null,
    run_blocked_reasons: { story: null, script: null, bible: null, board: null },
  };
}

function findById(nodes: TreeNode[], id: string): TreeNode | undefined {
  for (const node of nodes) {
    if (node.id === id) return node;
    if (node.children) {
      const hit = findById(node.children, id);
      if (hit) return hit;
    }
  }
  return undefined;
}

test("buildTree 含四道工序节点与状态", () => {
  const project = projectWith({
    story: {
      status: "adopted",
      versions: [1],
      adopted_version: 1,
      reviews: { 1: { status: "adopted" } },
    },
    script: {
      status: "pending_review",
      versions: [1],
      adopted_version: null,
      reviews: { 1: { status: "pending" } },
    },
  });
  const tree = buildTree(project);
  assert.equal(tree.length, 5);
  assert.equal(tree[0]!.kind, "brief");
  assert.match(tree[0]!.label, /项目简报/);
  assert.deepEqual(tree.slice(1).map(n => n.label), ["01 故事", "02 剧本", "03 设定集", "04 分镜板"]);
  assert.deepEqual(tree[1]!.status, { kind: "process", status: "adopted" });
  assert.deepEqual(tree[2]!.status, { kind: "process", status: "pending_review" });
  assert.deepEqual(tree[3]!.status, { kind: "process", status: "ready" });
  assert.deepEqual(tree[4]!.status, { kind: "process", status: "ready" });
});

test("版本节点带审阅状态；viewingVersion 优先采用", () => {
  const state: StageState = {
    status: "adopted",
    versions: [1, 2],
    adopted_version: 1,
    reviews: {
      1: { status: "adopted" },
      2: { status: "pending" },
    },
  };
  assert.equal(viewingVersion(state), 1);
  const tree = buildTree(projectWith({ story: state }));
  const v1 = findById(tree, "story/v1");
  const v2 = findById(tree, "story/v2");
  assert.deepEqual(v1?.status, { kind: "review", status: "adopted" });
  assert.deepEqual(v2?.status, { kind: "review", status: "pending" });
  assert.equal(viewingVersion({
    status: "pending_review",
    versions: [1, 2],
    adopted_version: null,
    reviews: { 1: { status: "discarded" }, 2: { status: "pending" } },
  }), 2);
});

test("设定集分组与剧本场次、分镜镜头", () => {
  const script = sample("script");
  const bible = sample("bible");
  const board = sample("board");
  const project = projectWith({
    script: {
      status: "adopted",
      versions: [1],
      adopted_version: 1,
      reviews: { 1: { status: "adopted" } },
    },
    bible: {
      status: "adopted",
      versions: [1],
      adopted_version: 1,
      reviews: { 1: { status: "adopted" } },
    },
    board: {
      status: "adopted",
      versions: [1],
      adopted_version: 1,
      reviews: { 1: { status: "adopted" } },
    },
  });
  const tree = buildTree(project, { script, bible, board });
  assert.ok(findById(tree, "script/scene:S01"));
  assert.match(findById(tree, "script/scene:S01")!.label, /^S01 /);
  assert.equal(locationShort("外景·旧候船亭·傍晚"), "旧候船亭");

  assert.ok(findById(tree, "bible/group:characters"));
  assert.ok(findById(tree, "bible/entry:C01"));
  assert.match(findById(tree, "bible/entry:C01")!.label, /程禾 C01/);
  assert.ok(findById(tree, "bible/group:props"));
  assert.ok(findById(tree, "bible/group:locations"));

  assert.ok(findById(tree, "board/scene:S01"));
  assert.ok(findById(tree, "board/shot:S01-01"));
});

test("筛选保留匹配节点的祖先", () => {
  const bible = sample("bible");
  const project = projectWith({
    bible: {
      status: "adopted",
      versions: [1],
      adopted_version: 1,
      reviews: { 1: { status: "adopted" } },
    },
  });
  const tree = buildTree(project, { bible });
  const filtered = filterTree(tree, "程禾");
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0]!.id, "stage:bible");
  assert.ok(findById(filtered, "bible/group:characters"));
  assert.ok(findById(filtered, "bible/entry:C01"));
  assert.equal(findById(filtered, "bible/entry:C02"), undefined);
  assert.equal(findById(filtered, "stage:story"), undefined);
});

test("无本地记忆时默认不展开版本/场次/实体，只见顶层", () => {
  assert.deepEqual([...loadExpandedIds("fresh-project", [])], []);
  const bible = sample("bible");
  const project = projectWith({
    story: {
      status: "adopted",
      versions: [1],
      adopted_version: 1,
      reviews: { 1: { status: "adopted" } },
    },
    bible: {
      status: "adopted",
      versions: [1],
      adopted_version: 1,
      reviews: { 1: { status: "adopted" } },
    },
  });
  const tree = buildTree(project, { bible });
  assert.ok(findById(tree, "story/versions"));
  assert.ok(findById(tree, "bible/group:characters"));
  const visible = flattenVisible(tree, new Set());
  assert.deepEqual(
    visible.map(node => node.id),
    ["brief", "stage:story", "stage:script", "stage:bible", "stage:board"],
  );
});


test("阶段导航固定单行五阶段，提供版本状态与图标插槽，没有总览和关闭按钮", async () => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { WorkbenchTabBar } = await import("../src/features/workbench/components/WorkbenchTabBar.js");
  const { defaultTabsState } = await import("../src/features/workbench/lib/tabs.js");
  const state = defaultTabsState();
  const project = projectWith({
    story: { status: "adopted", versions: [1, 2], adopted_version: 1, reviews: { 1: { status: "adopted" }, 2: { status: "pending" } } },
    script: { status: "stale", versions: [1], adopted_version: 1 },
    bible: { status: "adopted", versions: [1], adopted_version: 1 },
  });
  const html = renderToStaticMarkup(createElement(WorkbenchTabBar, {
    tabs: state.tabs, activeId: "artifact:story", project, onFocus: () => {},
    activeMeta: createElement("button", { "aria-label": "版本状态" }, "v2"),
    actions: createElement("button", { "aria-label": "放大预览" }),
    treeAction: createElement("button", { "aria-label": "文件树" }),
    moreActions: createElement("button", { "aria-label": "更多操作" }),
  }));
  assert.equal((html.match(/role="tab"/g) ?? []).length, 5);
  for (const name of ["简报", "故事", "剧本", "设定", "分镜"]) assert.ok(html.includes(`>${name}</span>`));
  assert.doesNotMatch(html, /总览|关闭|closable-tabs-trigger/);
  assert.match(html, /data-status="pending"/);
  assert.match(html, /data-status="stale"/);
  assert.match(html, /data-status="adopted"/);
  assert.ok(html.indexOf('aria-label="版本状态"') < html.indexOf('data-stage="script"'));
  assert.ok(html.indexOf('aria-label="放大预览"') < html.indexOf('aria-label="文件树"'));
  assert.ok(html.indexOf('aria-label="文件树"') < html.indexOf('aria-label="更多操作"'));
  assert.doesNotMatch(html, /<button[^>]*>[^]*?<button[^]*?<\/button>[^<]*<\/button>/);
});
