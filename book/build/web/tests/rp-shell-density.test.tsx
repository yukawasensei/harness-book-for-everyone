import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TooltipProvider } from "../src/components/ui/tooltip.js";
import { LeftRailHeader } from "../src/app/LeftRail.js";
import { CenterRailHeader } from "../src/app/CenterRail.js";
import { WorkbenchTabBar } from "../src/features/workbench/components/WorkbenchTabBar.js";
import { SessionList } from "../src/features/sessions/components/SessionList.js";
import { TreeRow } from "../src/features/workbench/components/TreeRow.js";
import { ArtifactTabHeader } from "../src/features/artifacts/components/ArtifactTabHeader.js";
import { ArtifactPreview } from "../src/features/artifacts/components/ArtifactPreview.js";
import { useReviewFlow } from "../src/features/artifacts/hooks/use-review-flow.js";
import { sample } from "../../src/testing/fixtures.js";
import { initialWorkflow } from "../../src/workflow/index.js";

const read = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
const render = (node: ReactNode) => renderToStaticMarkup(<TooltipProvider>{node}</TooltipProvider>);

test("三栏头同为 44px / 16px，头部图标为 16px / 28px 方形按钮", () => {
  const headers = [render(<LeftRailHeader />), render(<CenterRailHeader projectTitle="测试" onToggleLeft={() => {}} onToggleRight={() => {}} />),
    render(<WorkbenchTabBar activeId="brief" onFocus={() => {}} />)];
  for (const html of headers) assert.match(html, /class="[^"]*h-11[^"]*px-panel/);
  for (const html of headers.slice(0, 2)) {
    for (const svg of html.matchAll(/<svg[^>]*class="([^"]*)"/g)) assert.match(svg[1], /\bsize-4\b/);
    for (const button of html.matchAll(/<button[^>]*class="([^"]*)"/g)) assert.match(button[1], /\bsize-7\b/);
  }
});

test("项目行至少 32px，标题 13px / 时间 11px，等待点复用状态组件", () => {
  const stages = initialWorkflow(); stages.story.status = "pending_review";
  const html = render(<SessionList projects={[{ id: "p1", format_version: 2, title: "项目", stages,
    updated_at: "2026-11-12T00:00:00Z", running: null, last_run: null,
    run_blocked_reasons: { story: null, script: null, bible: null, board: null } }]} selectedId="p1" onSelect={() => {}} onCreate={() => {}} />);
  assert.match(html, /px-panel/); assert.match(html, /min-h-list-row/);
  assert.match(html, /text-ui/); assert.match(html, /text-2xs/);
  assert.match(html, /aria-label="待你审阅"/);
  assert.match(read("features/sessions/components/ProjectThreadGroup.tsx"), /<StatusIndicator/);
});

test("阶段点击区至少 32px、13px；状态点与树复用，键盘切换关闭滑动", () => {
  const html = render(<WorkbenchTabBar activeId="brief" onFocus={() => {}} />);
  assert.equal((html.match(/role="tab"/g) ?? []).length, 5);
  for (const tab of html.matchAll(/<button[^>]*role="tab"[^>]*>/g)) {
    assert.match(tab[0], /min-h-list-row/); assert.match(tab[0], /text-ui/);
  }
  const source = read("features/workbench/components/WorkbenchTabBar.tsx");
  assert.match(source, /<StatusIndicator/); assert.match(source, /layoutId=/);
  assert.match(source, /onKeyDownCapture/); assert.match(source, /useReducedMotion/);
  const tree = render(<TreeRow node={{ id: "brief", kind: "brief", label: "简报", openable: true }} depth={0} expanded={false} active={false} focused={false} onToggle={() => {}} onOpen={() => {}} onFocus={() => {}} />);
  assert.match(tree, /min-h-list-row/); assert.match(tree, /text-ui/);
});

test("面板宽度使用 Motion token，拖动与键盘即时，决定栏由 Presence 管理退出", () => {
  for (const file of ["app/AppShell.tsx", "features/workbench/hooks/use-artifact-tree-panel.ts"]) {
    const source = read(file);
    assert.match(source, /usePanelMotion/);
    assert.doesNotMatch(source, /setTimeout|transition-\[flex-grow\]/);
  }
  const panel = read("features/workbench/components/ArtifactTreePanel.tsx");
  assert.match(panel, /motion\.aside/); assert.match(panel, /useMotionPresets/);
  assert.doesNotMatch(panel, /transition-transform|translate-x-full/);
  const decision = read("features/artifacts/components/DecisionBar.tsx");
  assert.match(decision, /<AnimatePresence/); assert.match(decision, /motion\.div/); assert.match(decision, /fadeInUp/);
});

test("右栏头图标 16px / 按钮 28px，版本 13px / 状态 12px，视图切换即时", () => {
  function Header() {
    const flow = useReviewFlow({ stage: "story", version: 1, loaded: true, busy: false,
      demo: false, runReason: null, onReview: async () => true, onRevise() {} });
    return <ArtifactTabHeader stage="story" versions={[1]} version={1} view="preview" canCompare canExpand
      onExpand={() => {}} onViewChange={() => {}} onVersionChange={() => {}} flow={flow}
      more={{ runReason: null, reassembleReason: null, onOpenRating() {}, onRun() {},
        onConfirmValid() {}, onReassemble() {}, onExport() {} }} />;
  }
  const html = render(<Header />);
  for (const svg of html.matchAll(/<svg[^>]*class="([^"]*)"/g)) {
    if (!svg[1].includes("chevron-down")) assert.match(svg[1], /\bsize-4\b/);
  }
  for (const tab of html.matchAll(/<button[^>]*role="tab"[^>]*>/g)) {
    assert.match(tab[0], /size-7/); assert.match(tab[0], /transition-none/);
  }
  assert.match(html, /h-8[^"]*text-ui[^"]*font-mono/);
  assert.match(html, /text-xs/); assert.match(html, /待审阅/);
});

test("稿件保留阅读宽度和大标题，14px 正文使用 token 新行高", () => {
  const story = render(<ArtifactPreview stage="story" value={sample("story")} />);
  assert.match(story, /max-w-full/); assert.match(story, /text-2xl/); assert.match(story, /text-base leading-relaxed/);
  for (const file of ["ArtifactPreview.tsx", "board/BoardShotCard.tsx", "board/BoardPromptSection.tsx", "CompareContent.tsx"]) {
    assert.doesNotMatch(read(`features/artifacts/components/${file}`), /text-sm leading-relaxed/, file);
  }
});
