import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TooltipProvider } from "../src/components/ui/tooltip.js";
import { WorkbenchTabBar } from "../src/features/workbench/components/WorkbenchTabBar.js";
import { ArtifactTreeToggle } from "../src/features/workbench/components/ArtifactTreePanel.js";
import { ArtifactTabHeader } from "../src/features/artifacts/components/ArtifactTabHeader.js";
import { ArtifactPreview } from "../src/features/artifacts/components/ArtifactPreview.js";
import { DecisionBar } from "../src/features/artifacts/components/DecisionBar.js";
import { useReviewFlow } from "../src/features/artifacts/hooks/use-review-flow.js";
import type { ProjectDetail } from "../../src/server/protocol.js";
import { initialWorkflow } from "../../src/workflow/index.js";
import { sample } from "../../src/testing/fixtures.js";

function makeProject(): ProjectDetail {
  const stages = initialWorkflow();
  stages.story = { status: "adopted", versions: [1], adopted_version: 1, reviews: { 1: { status: "adopted" } } };
  stages.script = { status: "adopted", versions: [1], adopted_version: 1, reviews: { 1: { status: "adopted" } } };
  stages.bible = { status: "adopted", versions: [1], adopted_version: 1, reviews: { 1: { status: "adopted" } } };
  stages.board = { status: "ready", versions: [], adopted_version: null };
  return {
    format_version: 2,
    id: "p1",
    title: "测试项目",
    updated_at: "2026-11-13T00:00:00Z",
    brief: { versions: [1], current_version: 1 },
    stages,
    running: { id: "run-1", stage: "board", started_at: "2026-11-13T00:00:00Z", abort_requested: false },
    last_run: null,
    run_blocked_reasons: { story: null, script: null, bible: null, board: null },
  };
}

test("R2 效果1上层：WorkbenchTabBar 五阶段连线步骤条、状态标识与 N/5 阶段已采用计数", () => {
  const project = makeProject();
  const html = renderToStaticMarkup(
    <WorkbenchTabBar activeId="artifact:bible" project={project} onFocus={() => {}} />,
  );
  assert.equal((html.match(/role="tab"/g) ?? []).length, 5);
  assert.equal((html.match(/data-stage-connector/g) ?? []).length, 4);
  for (const name of ["简报", "故事", "剧本", "设定", "分镜"]) {
    assert.ok(html.includes(name), `应包含阶段 ${name}`);
  }
  assert.match(html, /data-stage="bible"[^>]*data-status="adopted"/);
  assert.match(html, /data-stage="board"[^>]*data-status="running"/);
  assert.ok(html.includes("4 / 5 阶段已采用"));
});

test("R2 效果1下层：ArtifactTabHeader 展示稿名、版本、Badge 状态变体与带文字的操作按钮", () => {
  const state = initialWorkflow().bible;
  state.versions = [1];
  state.status = "adopted";
  state.adopted_version = 1;
  state.reviews = { 1: { status: "adopted" } };

  function Header() {
    const flow = useReviewFlow({
      stage: "bible", state, version: 1, loaded: true, busy: false,
      demo: false, runReason: null, onReview: async () => true, onRevise() {},
    });
    return (
      <TooltipProvider>
        <ArtifactTabHeader
          stage="bible"
          versions={[1]}
          version={1}
          state={state}
          view="preview"
          canCompare={false}
          canExpand
          onExpand={() => {}}
          onViewChange={() => {}}
          onVersionChange={() => {}}
          flow={flow}
          treeAction={<ArtifactTreeToggle open={false} onOpenChange={() => {}} />}
          more={{
            runReason: null, reassembleReason: null, onOpenRating() {}, onRun() {},
            onConfirmValid() {}, onReassemble() {}, onExport() {},
          }}
        />
      </TooltipProvider>
    );
  }

  const html = renderToStaticMarkup(<Header />);
  assert.match(html, /font-serif[^>]*>设定集</);
  assert.match(html, /data-slot="badge"[^>]*>.*已采用/);
  for (const label of ["预览", "源文件", "对比", "文件树", "放大", "更多"]) {
    assert.ok(html.includes(`>${label}</span>`), `操作按钮应带文字：${label}`);
  }
});

test("R2 效果2与4：ArtifactPanel 纸面容器与四阶段中文眉标及衬线标题", () => {
  const panelSrc = readFileSync(new URL("../src/features/artifacts/components/ArtifactPanel.tsx", import.meta.url), "utf8");
  assert.match(panelSrc, /bg-desk/);
  assert.match(panelSrc, /bg-paper/);
  assert.match(panelSrc, /shadow-paper/);
  assert.match(panelSrc, /max-w-\[760px\]/);

  for (const [stage, kicker] of [
    ["story", "故事 · 第 1 版"],
    ["script", "剧本 · 第 1 版"],
    ["bible", "设定集 · 第 1 版"],
    ["board", "分镜板 · 第 1 版"],
  ] as const) {
    const html = renderToStaticMarkup(<ArtifactPreview stage={stage} value={sample(stage)} version={1} />);
    assert.ok(html.includes(kicker), `${stage} 应包含眉标 ${kicker}`);
    assert.match(html, /<h2[^>]*font-serif/, `${stage} 标题应使用 font-serif`);
  }
});

test("R2 效果3：设定稿按人物小传双列排版，含编号眉标、衬线名、固定描述、出场标签与可展开定位性格", () => {
  const bible = sample("bible");
  const html = renderToStaticMarkup(<ArtifactPreview stage="bible" value={bible} version={1} />);
  assert.ok(html.includes("角色小传"));
  assert.match(html, /xl:grid-cols-2/);
  assert.ok(html.includes(bible.characters[0].id));
  assert.ok(html.includes(bible.characters[0].name));
  assert.ok(html.includes("固定描述"));
  assert.ok(html.includes("出场场次"));
  assert.ok(html.includes("叙事定位与性格"));
  assert.ok(html.includes("道具"));
  assert.ok(html.includes("地点"));
});

test("R2 效果5：DecisionBar 待审阅时只渲染一个实心主按钮", () => {
  function Harness() {
    const flow = useReviewFlow({
      stage: "story", state: initialWorkflow().story, version: 1, loaded: true,
      busy: false, demo: false, runReason: null, onReview: async () => true, onRevise() {},
    });
    return <DecisionBar flow={flow} running={false} />;
  }
  const html = renderToStaticMarkup(<Harness />);
  assert.equal((html.match(/<button/g) ?? []).length, 1);
  assert.match(html, /bg-primary/);
});
