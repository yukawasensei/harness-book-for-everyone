import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Diagnosis } from "../../src/contracts/diagnosis.js";
import {
  BoardShotCard,
  DiagnosisPanel,
  DiagnosisResult,
  DIAGNOSIS_EMPTY_ISSUES,
  DIAGNOSIS_REFERENCE_NOTICE,
  DIAGNOSIS_REWORK_LABEL,
  DIAGNOSIS_START_LABEL,
  buildDiagnosisReworkBody,
  canShowDiagnosisButton,
  formatReadScope,
  sortIssuesBySeverity,
  submitDiagnosisRework,
} from "../src/features/artifacts/index.js";
import { MOCK_BIBLE, MOCK_BOARD } from "../src/features/artifacts/components/board/mock-data.js";

const sampleDiagnosis: Diagnosis = {
  summary: "第二场可明确人物选择",
  read_scope: [
    { stage: "story", version: 1 },
    { stage: "script", version: 2 },
  ],
  issues: [
    {
      issue_id: "I01",
      dimension: "character",
      location: "S02",
      quote: "陆岑轻转怀表发条",
      problem: "选择仍偏被动",
      cause: "缺少可见反馈",
      fix: "补一句主动决定",
      severity: "minor",
    },
    {
      issue_id: "I02",
      dimension: "structure",
      location: "S01",
      quote: "计时器静止",
      problem: "因果不够清楚",
      cause: "缺少前置信息",
      fix: "先交代计时器含义",
      severity: "blocker",
    },
    {
      issue_id: "I03",
      dimension: "appeal",
      location: "beats[1]",
      quote: "空白磁片",
      problem: "张力不足",
      cause: "冲突点后置",
      fix: "提前露出代价",
      severity: "major",
    },
  ],
};

test("诊断按钮可见性：discarded 隐藏，其余状态可显示", () => {
  assert.equal(canShowDiagnosisButton("discarded"), false);
  assert.equal(canShowDiagnosisButton("pending"), true);
  assert.equal(canShowDiagnosisButton("adopted"), true);
  assert.equal(canShowDiagnosisButton("changes_requested"), true);
  assert.equal(canShowDiagnosisButton(null), true);
  const discarded = renderToStaticMarkup(
    <DiagnosisPanel
      projectId="p1" stage="script" version={1} reviewStatus="discarded"
      busy={false} runReason={null}
      onStart={async () => true} onRework={async () => true} onRevise={() => {}}
    />,
  );
  assert.equal(discarded, "");
  assert.ok(!discarded.includes(DIAGNOSIS_START_LABEL));
});

test("诊断问题按严重度排序：阻断优先于重要与次要", () => {
  assert.deepEqual(
    sortIssuesBySeverity(sampleDiagnosis.issues).map(issue => issue.issue_id),
    ["I02", "I03", "I01"],
  );
});

test("读取范围与返工请求体", () => {
  assert.equal(formatReadScope(sampleDiagnosis.read_scope), "读取了：故事 v1、剧本 v2");
  assert.equal(formatReadScope([]), "读取了：无");
  assert.deepEqual(
    buildDiagnosisReworkBody({ diagnosisId: "d1", issueIds: ["I02", "I01"] }),
    { diagnosis_id: "d1", diagnosis_issue_ids: ["I02", "I01"] },
  );
  assert.deepEqual(
    buildDiagnosisReworkBody({ diagnosisId: "d1", issueIds: ["I01"], note: "  再紧一点  " }),
    { diagnosis_id: "d1", diagnosis_issue_ids: ["I01"], note: "再紧一点" },
  );
});

test("按选中问题返工：先提交再开跑；空选不触发", async () => {
  const empty: string[] = [];
  assert.equal(await submitDiagnosisRework(
    { diagnosisId: "d1", issueIds: [] },
    async () => { empty.push("review"); return true; },
    () => { empty.push("revise"); },
  ), false);
  assert.deepEqual(empty, []);

  const calls: string[] = [];
  assert.equal(await submitDiagnosisRework(
    { diagnosisId: "d1", issueIds: ["I02"], note: "保留计时器" },
    async body => {
      calls.push(JSON.stringify(body));
      return true;
    },
    () => { calls.push("revise"); },
  ), true);
  assert.deepEqual(calls, [
    JSON.stringify({ diagnosis_id: "d1", diagnosis_issue_ids: ["I02"], note: "保留计时器" }),
    "revise",
  ]);
});

test("诊断结果面板：参考标识、排序、维度中文名、带入输入框与无返工按钮", () => {
  const withIssues = renderToStaticMarkup(
    <DiagnosisResult
      diagnosis={sampleDiagnosis}
      busy={false}
      reworkDisabledReason={null}
      onRework={async () => true}
    />,
  );
  assert.ok(withIssues.includes(DIAGNOSIS_REFERENCE_NOTICE));
  assert.ok(withIssues.includes("读取了：故事 v1、剧本 v2"));
  assert.ok(withIssues.includes("故事吸引力"));
  assert.ok(withIssues.includes("结构完整"));
  assert.ok(withIssues.includes("角色辨识度"));
  // U03: 删除原「按选中问题返工」按钮
  assert.ok(!withIssues.includes(DIAGNOSIS_REWORK_LABEL));
  assert.ok(withIssues.includes(DIAGNOSIS_START_LABEL) === false);
  // 未勾选时不显示「带入输入框」
  assert.ok(!withIssues.includes("带入输入框"));

  const blockerPos = withIssues.indexOf("I02");
  const majorPos = withIssues.indexOf("I03");
  const minorPos = withIssues.indexOf("I01");
  assert.ok(blockerPos >= 0 && majorPos > blockerPos && minorPos > majorPos);

  // 勾选问题后显示次级按钮「带入输入框」
  const withSelected = renderToStaticMarkup(
    <DiagnosisResult
      diagnosis={sampleDiagnosis}
      diagnosisId="diag_01"
      defaultSelected={["I02"]}
      busy={false}
    />,
  );
  assert.ok(withSelected.includes("带入输入框"));
  assert.ok(withSelected.includes("已选 1 个问题"));
  assert.ok(!withSelected.includes(DIAGNOSIS_REWORK_LABEL));

  const empty = renderToStaticMarkup(
    <DiagnosisResult
      diagnosis={{ summary: "暂无", read_scope: [{ stage: "script", version: 1 }], issues: [] }}
      busy={false}
      reworkDisabledReason={null}
      onRework={async () => true}
    />,
  );
  assert.ok(empty.includes(DIAGNOSIS_EMPTY_ISSUES));
  assert.ok(!empty.includes(DIAGNOSIS_REWORK_LABEL));
  assert.ok(!empty.includes("带入输入框"));
});

test("分镜预览显示 purpose；旧板缺省不显示意图行", () => {
  const withPurpose = renderToStaticMarkup(
    <BoardShotCard shot={MOCK_BOARD.shots[0]} bible={MOCK_BIBLE} />,
  );
  assert.ok(withPurpose.includes("意图：建立人物面对空白格的迟疑"));

  const legacy = {
    ...MOCK_BOARD.shots[2],
    purpose: undefined,
  };
  const withoutPurpose = renderToStaticMarkup(
    <BoardShotCard shot={legacy} bible={MOCK_BIBLE} />,
  );
  assert.ok(!withoutPurpose.includes("意图："));
});
