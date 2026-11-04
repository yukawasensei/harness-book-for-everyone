import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ProjectDetail } from "../../src/server/protocol.js";
import { initialWorkflow } from "../../src/workflow/index.js";
import { BibleImpactNotice } from "../src/features/artifacts/components/BibleImpactNotice.js";
import { queryKeys } from "../src/lib/api/query-keys.js";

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
