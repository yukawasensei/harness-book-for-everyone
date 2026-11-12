import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ProjectDetail, RunRecordsResponse } from "../../src/server/protocol.js";
import { initialWorkflow } from "../../src/workflow/index.js";
import { queryKeys } from "../src/lib/api/query-keys.js";
import { runRecordsKey } from "../src/features/runs/lib/queries.js";
import { Sheet } from "../src/components/ui/sheet.js";
import { RunChecksDrawer, RunChecksContent } from "../src/features/artifacts/components/RunChecksDrawer.js";
import type { DiagnosisRecord } from "../../src/project/diagnoses.js";

const sampleProject: ProjectDetail = {
  format_version: 2,
  id: "proj_123",
  title: "赛博朋克故事",
  stages: {
    ...initialWorkflow(),
    story: {
      status: "pending_review",
      versions: [1, 2],
      adopted_version: null,
      reviews: {
        2: { status: "pending", at: "2026-11-12T10:00:00Z", note: "注意第二幕张力" },
      },
    },
  },
  updated_at: "2026-11-12T10:00:00Z",
  running: null,
  run_blocked_reasons: { story: null, script: null, bible: null, board: null },
  version_metadata: {
    story: {
      2: { revision: { revise_from: 1, resubmitted: [], reused: [], removed: [] } },
    },
  },
  last_run: {
    id: "run_last",
    stage: "story",
    started_at: "2026-11-12T09:50:00Z",
    abort_requested: false,
    stop_reason: "draft_written",
    errors: [],
    duration_ms: 1500,
    usage: {
      input: 50, output: 50, totalTokens: 100, cacheRead: 0, cacheWrite: 0,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    },
  },
};

const sampleRunRecords: RunRecordsResponse = {
  truncated: false,
  records: [
    {
      id: "run_01",
      stage: "story",
      started_at: "2026-11-12T09:50:00Z",
      duration_ms: 1500,
      stop_reason: "draft_written",
      turns: 2,
      has_errors: false,
      scan_truncated: false,
    },
    {
      id: "run_00",
      stage: "story",
      started_at: "2026-11-12T09:00:00Z",
      duration_ms: 2200,
      stop_reason: "model_error",
      turns: 1,
      has_errors: true,
      scan_truncated: false,
    },
  ],
};

const sampleDiagnosisRecord: DiagnosisRecord = {
  id: "diag_abc",
  stage: "story",
  version: 2,
  at: "2026-11-12T10:05:00Z",
  source: "model_reference",
  model: "qwen",
  rubric_version: "human-v1/diagnosis-v1",
  read_scope: [{ stage: "story", version: 2 }],
  duration_ms: 800,
  stop_reason: "diagnosis_submitted",
  errors: [],
  diagnosis: {
    summary: "第一幕节奏略缓",
    read_scope: [{ stage: "story", version: 2 }],
    issues: [
      {
        issue_id: "I01",
        dimension: "structure",
        location: "scene 1",
        quote: "钟声响起",
        problem: "缺少紧迫感",
        cause: "动机未交代",
        fix: "增加危机提示",
        severity: "major",
      },
    ],
  },
};

test("RunChecksDrawer 关闭时不渲染抽屉内容，受控属性完整", () => {
  const client = new QueryClient();
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <RunChecksDrawer
        open={false}
        onOpenChange={() => {}}
        projectId="proj_123"
        target={{ stage: "story", version: 2 }}
        project={sampleProject}
      />
    </QueryClientProvider>,
  );
  assert.equal(html, "");
  assert.equal(typeof RunChecksDrawer, "function");
  client.clear();
});

test("RunChecksContent 打开时渲染标题与两节小标题，且不套卡片容器", () => {
  const client = new QueryClient();
  client.setQueryData(runRecordsKey("proj_123"), sampleRunRecords);
  client.setQueryData(queryKeys.diagnosis("proj_123", "story", 2), {
    latest: sampleDiagnosisRecord,
    history: [sampleDiagnosisRecord],
  });

  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <Sheet open={true}>
        <RunChecksContent
          open={true}
          onOpenChange={() => {}}
          projectId="proj_123"
          target={{ stage: "story", version: 2 }}
          project={sampleProject}
        />
      </Sheet>
    </QueryClientProvider>,
  );

  // 标题
  assert.ok(html.includes("运行与检查"));
  // 两节小标题
  assert.ok(html.includes("本版检查"));
  assert.ok(html.includes("运行记录"));
  // 不使用 emoji
  assert.doesNotMatch(html, /[\u{1F300}-\u{1F9FF}]/u);
  // 不套阴影卡片/Card (不含 shadow- 开头的卡片或 card 类套在整个 section 外)
  assert.doesNotMatch(html, /rounded-xl border bg-card/);

  client.clear();
});

test("本版检查小节：展示审阅意见、改稿摘要、模型诊断与 U03 勾选", () => {
  const client = new QueryClient();
  client.setQueryData(runRecordsKey("proj_123"), sampleRunRecords);
  client.setQueryData(queryKeys.diagnosis("proj_123", "story", 2), {
    latest: sampleDiagnosisRecord,
    history: [sampleDiagnosisRecord],
  });

  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <Sheet open={true}>
        <RunChecksContent
          open={true}
          onOpenChange={() => {}}
          projectId="proj_123"
          target={{ stage: "story", version: 2 }}
          project={sampleProject}
        />
      </Sheet>
    </QueryClientProvider>,
  );

  // 审阅历史与意见展示
  assert.ok(html.includes("注意第二幕张力"));
  assert.ok(html.includes("审阅意见"));

  // 模型诊断：保留按钮与边界标识，无按选中问题返工按钮 (U03)
  assert.ok(html.includes("请模型诊断这一版"));
  assert.ok(html.includes("仅参考"));
  assert.ok(!html.includes("按选中问题返工"));

  // 问题内容
  assert.ok(html.includes("第一幕节奏略缓"));
  assert.ok(html.includes("缺少紧迫感"));

  client.clear();
});

test("运行记录小节：展示最近运行摘要与全部运行列表，含错误提示", () => {
  const client = new QueryClient();
  client.setQueryData(runRecordsKey("proj_123"), sampleRunRecords);
  client.setQueryData(queryKeys.diagnosis("proj_123", "story", 2), {
    latest: null,
    history: [],
  });

  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <Sheet open={true}>
        <RunChecksContent
          open={true}
          onOpenChange={() => {}}
          projectId="proj_123"
          target={{ stage: "story", version: 2 }}
          project={sampleProject}
        />
      </Sheet>
    </QueryClientProvider>,
  );

  // 最近运行摘要 (RunSummaryCard)
  assert.ok(html.includes("最近运行"));
  assert.ok(html.includes("故事"));

  // 全部运行列表
  assert.ok(html.includes("全部运行"));
  assert.ok(html.includes("run_01") || html.includes("故事"));
  // 错误记录标识
  assert.ok(html.includes("记录含错误") || html.includes("出错"));

  client.clear();
});

test("版本为 null 时优雅提示", () => {
  const client = new QueryClient();
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <Sheet open={true}>
        <RunChecksContent
          open={true}
          onOpenChange={() => {}}
          projectId="proj_123"
          target={{ stage: "story", version: null }}
          project={sampleProject}
        />
      </Sheet>
    </QueryClientProvider>,
  );
  assert.ok(html.includes("尚无版本"));
  client.clear();
});
