import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ProjectDetail } from "../../src/server/protocol.js";
import { initialWorkflow } from "../../src/workflow/index.js";
import { BibleImpactNotice } from "../src/features/artifacts/components/BibleImpactNotice.js";
import { ReviewPanel } from "../src/features/artifacts/components/ReviewPanel.js";
import { queryKeys } from "../src/lib/api/query-keys.js";

const here = dirname(fileURLToPath(import.meta.url));

test("设定影响标题与条目来自所选改稿，不被当前分镜来源覆盖", () => {
  const client = new QueryClient();
  const project: ProjectDetail = {
    format_version: 2, id: "p", title: "设定改稿", stages: initialWorkflow(),
    updated_at: "2026-11-04T00:00:00Z", running: null, last_run: null,
    run_blocked_reasons: { story: null, script: null, bible: null, board: null },
    version_metadata: { bible: { 2: { revision: { revise_from: 1, resubmitted: [], reused: [], removed: [] } } } },
    bible_impact: { unknown: false, from: 2, to: 2, changes: [], shots: [] },
  };
  client.setQueryData(queryKeys.bibleImpact("p", 2, undefined, 1), {
    unknown: false, from: 1, to: 2, changes: [{ id: "C01", name: "程禾", fields: ["appearance"] }], shots: [],
  });
  const render = (version: number) => renderToStaticMarkup(<QueryClientProvider client={client}>
    <BibleImpactNotice project={project} stage="bible" version={version} />
  </QueryClientProvider>);
  const html = render(2);
  assert.match(html, /设定影响分析（设定集 v1 → v2）/);
  assert.match(html, /程禾（C01）：外观/);
  assert.ok(!html.includes("未知来源"));
  assert.equal(render(1), "");
  client.clear();
});

test("ArtifactPanel 兄弟组件 key 带种类前缀且互不冲突", () => {
  const src = readFileSync(join(here, "../src/features/artifacts/components/ArtifactPanel.tsx"), "utf8");
  const bibleKey = src.match(/<BibleImpactNotice\s+key=\{`([^`]+)`\}/);
  const reviewKey = src.match(/<ReviewPanel\s+key=\{`([^`]+)`\}/);
  assert.ok(bibleKey, "BibleImpactNotice 应有稳定 key");
  assert.ok(reviewKey, "ReviewPanel 应有稳定 key");
  assert.notEqual(bibleKey[1], reviewKey[1]);
  assert.match(bibleKey[1], /^bible-impact:\$\{stage\}:\$\{version\}$/);
  assert.match(reviewKey[1], /^review:\$\{stage\}:\$\{version\}$/);
  assert.doesNotMatch(src, /key=\{`\$\{stage\}:\$\{version\}`\}/);
});

test("同 stage/version 兄弟同渲时设定影响只一份，切换版本后仍为一份", () => {
  const client = new QueryClient();
  const stages = initialWorkflow();
  stages.board.versions = [1, 2];
  stages.board.status = "pending_review";
  const project: ProjectDetail = {
    format_version: 2, id: "p", title: "分镜影响", stages,
    updated_at: "2026-11-05T00:00:00Z", running: null, last_run: null,
    run_blocked_reasons: { story: null, script: null, bible: null, board: null },
    bible_impact: {
      unknown: false, from: 1, to: 2,
      changes: [{ id: "C01", name: "程禾", fields: ["appearance"] }],
      shots: ["S01-01"],
    },
  };
  const countNotices = (html: string) => (html.match(/设定影响分析/g) ?? []).length;
  const renderSlice = (stage: "board" | "script", version: number) => renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <div>
        <BibleImpactNotice key={`bible-impact:${stage}:${version}`} project={project} stage={stage} version={version} />
        <ReviewPanel
          key={`review:${stage}:${version}`}
          stage={stage} state={stages[stage]} version={version}
          loaded busy={false} demo={false} runReason={null} error=""
          onReview={async () => true} onRevise={() => {}} showActions={false}
        />
      </div>
    </QueryClientProvider>,
  );
  assert.equal(countNotices(renderSlice("board", 1)), 1);
  assert.equal(countNotices(renderSlice("board", 2)), 1);
  assert.equal(countNotices(renderSlice("script", 1)), 0);
  client.clear();
});
