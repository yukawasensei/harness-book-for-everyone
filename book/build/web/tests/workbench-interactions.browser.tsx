/**
 * Open /tests/workbench-browser.html with ego, then page.evaluate(async () => {
 *   const tests = await import('/tests/workbench-interactions.browser.tsx');
 *   return tests.runVersionLoopRegression();
 * });
 * runShellOpenRegression(true/false) requires an actual desktop/narrow viewport.
 * Network boundaries use offline fixtures; no model or project writes.
 */
import React, { Profiler, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ProjectDetail, ServerConfig } from "../../src/server/protocol";
import { Workbench } from "../src/features/workbench/components/Workbench";
import { storageKey } from "../src/features/workbench/lib/tab-storage";
import { treePanelStorageKey } from "../src/features/workbench/lib/tree-panel-storage";
import { TooltipProvider } from "../src/components/ui/tooltip";
import type { WorkbenchContent } from "../src/features/workbench/lib/tabs";
import { AppShell } from "../src/app/AppShell";
import "../src/styles/globals.css";

const config: ServerConfig = { mode: "demo", runnable_stages: ["story", "script", "bible", "board"] };
const project: ProjectDetail = {
  format_version: 2, id: "f1-regression", title: "F1", updated_at: "2026-11-04T00:00:00Z",
  running: null, last_run: null,
  stages: {
    story: { status: "ready", versions: [], adopted_version: null },
    script: { status: "pending_review", versions: [1, 2], adopted_version: 1, reviews: { 1: { status: "adopted" }, 2: { status: "pending" } } },
    bible: { status: "pending_review", versions: [1], adopted_version: null },
    board: { status: "locked", versions: [], adopted_version: null },
  },
  run_blocked_reasons: { story: null, script: null, bible: null, board: null },
};
const script = { scenes: [{ scene_id: "S01", heading: "内景·车站·日", summary: "测试", lines: [] }] };
const bible = { characters: [{ id: "C03", name: "陆岑", appearance: "灰色外套", appears_in: ["S01"] }], props: [], locations: [] };

function check(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
async function until(predicate: () => boolean, message: string) {
  const end = performance.now() + 2000;
  while (!predicate() && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 20));
  check(predicate(), message);
}

export async function runVersionLoopRegression() {
  const originalFetch = window.fetch;
  const originalSource = window.EventSource;
  const originalError = console.error;
  const errors: string[] = [], requests: string[] = [];
  let commits = 0;
  const observed = { content: null as WorkbenchContent | null };
  const currentContent = () => observed.content;
  const onContentChange = (content: WorkbenchContent | null) => { observed.content = content; };
  window.fetch = async input => {
    const path = String(input); requests.push(path);
    if (path.endsWith(`/projects/${project.id}`)) return Response.json(project);
    if (path.includes("/stages/script/versions/")) return Response.json(script);
    if (path.endsWith("/stages/bible/versions/1")) return Response.json(bible);
    return Response.json({ error: "版本不存在" }, { status: 422 });
  };
  window.EventSource = class { close() {} } as unknown as typeof EventSource;
  console.error = (...args) => { errors.push(args.map(String).join(" ")); };
  const key = storageKey(project.id), previous = localStorage.getItem(key);
  const treeKey = treePanelStorageKey(project.id), previousTree = localStorage.getItem(treeKey);
  localStorage.setItem(treeKey, JSON.stringify({ open: false, width: 260 }));
  localStorage.setItem(key, JSON.stringify({ formatVersion: 2, openStages: [{ stage: "script", version: 1, anchor: null }], activeId: "artifact:script" }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRoot(document.getElementById("test-root")!, { onUncaughtError: error => errors.push(String(error)) });
  const renderWorkbench = (openRequest?: React.ComponentProps<typeof Workbench>["openRequest"]) => {
    root.render(<QueryClientProvider client={client}><TooltipProvider><Profiler id="workbench" onRender={() => {
      commits++;
      if (commits > 60) throw new Error("Workbench exceeded 60 commits");
    }}><Workbench id={project.id} config={config} openRequest={openRequest} onContentChange={onContentChange} /></Profiler></TooltipProvider></QueryClientProvider>);
  };
  try {
    renderWorkbench();
    await until(() => errors.length > 0 || Boolean(document.getElementById("S01")), "script preview did not load");
    await new Promise(resolve => setTimeout(resolve, 1000));
    check(errors.length === 0, `Unexpected React error after ${commits} commits: ${errors[0]}`);
    check(commits < 30, `Unbounded updates: ${commits}`);
    check(currentContent()?.stage === "script" && currentContent()?.version === 1, "explicit v1 was overwritten by latest v2");
    renderWorkbench({ stage: "script", version: 2, view: "compare", nonce: 1 });
    await until(() => currentContent()?.stage === "script" && currentContent()?.version === 2, "script v2 did not open");
    renderWorkbench({ stage: "bible", version: null, anchor: "C03", nonce: 2 });
    await until(() => Boolean(document.getElementById("C03")), "anchored entry did not open in preview");
    check(currentContent()?.stage === "bible" && currentContent()?.version === 1 && currentContent()?.anchor === "C03", "target stage did not resolve its own version");
    check(!requests.some(path => path.includes("/bible/versions/2")), "requested nonexistent bible v2");
    renderWorkbench({ stage: "script", version: null, nonce: 3 });
    await until(() => currentContent()?.stage === "script" && currentContent()?.version === 1, "null did not resolve adopted v1");
    const navigation = document.querySelector('[aria-label="阶段工序"]');
    check(navigation?.querySelectorAll('[role="tab"]').length === 5, "fixed stage navigation missing");
    check(!navigation?.textContent?.includes("总览"), "overview still in navigation");
    check(document.querySelector('[aria-label="文件树"]')?.getAttribute("aria-pressed") === "false", "tree did not start collapsed");
    (document.querySelector('[aria-label="文件树"]') as HTMLButtonElement).click();
    await until(() => document.querySelector('[aria-label="文件树"]')?.getAttribute("aria-pressed") === "true", "tree panel did not open");
    const briefEntry = document.querySelector('[aria-label="文件树展开面板"] [data-tree-id="brief"]') as HTMLElement;
    check(briefEntry, "brief entry missing from tree");
    briefEntry.click();
    await until(() => currentContent()?.kind === "brief", "tree selection did not navigate");
    check(document.querySelector('[aria-label="文件树"]')?.getAttribute("aria-pressed") === "true", "tree selection closed panel");
    check(!document.querySelector('[role="dialog"]'), "tree created a modal dialog");
    check(errors.length === 0, `React errors during stage switching: ${errors.join("; ")}`);
    return { commits, requests, errors };
  } finally {
    root.unmount(); client.clear();
    window.fetch = originalFetch; window.EventSource = originalSource; console.error = originalError;
    if (previous === null) localStorage.removeItem(key); else localStorage.setItem(key, previous);
    if (previousTree === null) localStorage.removeItem(treeKey); else localStorage.setItem(treeKey, previousTree);
  }
}

function ShellHarness() {
  const [open, setOpen] = useState(false);
  return <AppShell projectTitle="F1" left="会话" right={<p>工作台内容</p>}
    center={<button onClick={() => setOpen(true)}>交稿卡打开</button>}
    artifactsOpen={open} onArtifactsOpenChange={setOpen} />;
}

export async function runShellOpenRegression(desktop: boolean) {
  check(matchMedia("(min-width: 64rem)").matches === desktop, "set the actual viewport before testing");
  const root = createRoot(document.getElementById("test-root")!);
  try {
    root.render(<ShellHarness />);
    await until(() => Boolean([...document.querySelectorAll("button")].find(button => button.textContent === "交稿卡打开")), "shell did not mount");
    if (desktop) {
      (document.querySelector('[aria-label="收起工作台"]') as HTMLButtonElement).click();
      await until(() => Boolean(document.querySelector('[aria-label="展开工作台"]')), "panel did not collapse");
    }
    const trigger = [...document.querySelectorAll("button")].find(button => button.textContent === "交稿卡打开" && button.getClientRects().length);
    check(trigger, "delivery card trigger missing"); trigger.click();
    await new Promise(resolve => setTimeout(resolve, 150));
    if (desktop) {
      check(!document.querySelector('[role="dialog"]'), "desktop opened a duplicate Sheet");
      check(document.querySelector('[aria-label="收起工作台"]'), "desktop panel stayed collapsed");
    } else {
      check(document.querySelector('[role="dialog"]')?.textContent?.includes("工作台内容"), "narrow viewport did not open Sheet");
    }
    return { desktop, dialogCount: document.querySelectorAll('[role="dialog"]').length };
  } finally { root.unmount(); }
}
