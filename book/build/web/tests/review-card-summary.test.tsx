import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ReviewCard } from "../src/features/chat/components/ReviewCard.js";
import { ReviewPanel } from "../src/features/artifacts/components/ReviewPanel.js";
import { SceneChangeSummary } from "../src/features/artifacts/components/SceneChangeSummary.js";
import {
  canCompareRevision,
  PROGRAM_ASSEMBLED_SUMMARY,
  reviewCardSummaryLines,
  revisionChangeLines,
} from "../src/features/artifacts/lib/revision-summary.js";
import {
  defaultTabsState,
  openArtifactInState,
} from "../src/features/workbench/lib/tabs.js";

const here = dirname(fileURLToPath(import.meta.url));

test("改动摘要：故事/设定集首版与基于 vN", () => {
  assert.deepEqual(reviewCardSummaryLines("story"), ["首版"]);
  assert.deepEqual(
    reviewCardSummaryLines("bible", { revise_from: 2, resubmitted: [], reused: [], removed: [] }),
    ["基于 v2 修改"],
  );
});

for (const stage of ["story", "bible"] as const) test(`${stage} v2 交稿卡为单行待审条目并带打开链接`, () => {
  const html = renderToStaticMarkup(<ReviewCard stage={stage} version={2}
    revision={{ revise_from: 1, resubmitted: [], reused: [], removed: [] }} onViewArtifact={() => {}} />);
  const name = stage === "story" ? "故事" : "设定集";
  assert.ok(html.includes(`${name} v2`));
  assert.ok(html.includes("待你审阅"));
  assert.ok(html.includes("bg-pending-subtle"));
  assert.ok(html.includes("打开"));
  assert.ok(!html.includes("查看变更"));
  assert.ok(!html.includes("查看并审阅"));
  assert.ok(!html.includes("首版"));
});

for (const stage of ["story", "bible"] as const) test(`${stage} 审阅区的整稿改稿来源不会误报没有条目变动`, () => {
  const html = renderToStaticMarkup(<ReviewPanel stage={stage} version={2}
    revision={{ revise_from: 1, resubmitted: [], reused: [], removed: [] }}
    loaded busy={false} demo={false} runReason={null} error="" onReview={async () => true} onRevise={() => {}} />);
  assert.match(html, /基于 v1 修改/);
  assert.ok(!html.includes("没有条目变动"));
});

test("改动摘要：剧本/分镜板场号行来自 SceneChanges", () => {
  const revision = {
    revise_from: 1,
    resubmitted: ["S02", "S04"],
    reused: ["S01", "S03"],
    removed: ["S05"],
  };
  assert.deepEqual(revisionChangeLines(revision), [
    "重交 S02、S04",
    "沿用 S01、S03",
    "删除 S05",
  ]);
  assert.deepEqual(reviewCardSummaryLines("script", revision), [
    "重交 S02、S04",
    "沿用 S01、S03",
    "删除 S05",
  ]);
  assert.deepEqual(reviewCardSummaryLines("board", undefined, { version: 1 }), ["首版"]);
  assert.equal(canCompareRevision(revision), true);
  assert.equal(canCompareRevision({ revise_from: null, resubmitted: [], reused: [], removed: [] }), false);
});

test("分镜板 v2 无改稿摘要时不标首版；有拼装标记则纯函数返回程序拼装文案", () => {
  assert.deepEqual(reviewCardSummaryLines("board", undefined, { version: 2 }), []);
  assert.deepEqual(
    reviewCardSummaryLines("board", undefined, { version: 2, programAssembled: true }),
    [PROGRAM_ASSEMBLED_SUMMARY],
  );
  const reassembled = renderToStaticMarkup(
    <ReviewCard
      stage="board"
      version={2}
      programAssembled
      onViewArtifact={() => {}}
    />,
  );
  assert.ok(reassembled.includes("分镜板 v2"));
  assert.ok(reassembled.includes("待你审阅"));
  assert.ok(reassembled.includes("打开"));
  assert.ok(!reassembled.includes("首版"));
});

test("SceneChangeSummary：超过 3 行显示再显示 N 项", () => {
  const lines = ["重交 S01", "沿用 S02", "沿用 S03", "删除 S04", "删除 S05"];
  const html = renderToStaticMarkup(<SceneChangeSummary lines={lines} />);
  assert.ok(html.includes("重交 S01"));
  assert.ok(html.includes("沿用 S03"));
  assert.ok(html.includes("再显示 2 项"));
  assert.ok(!html.includes("删除 S04"));
});

test("ReviewCard：单行条目、状态文案与文字链接打开/查看，无实心按钮与卡内场号摘要", () => {
  const revision = {
    revise_from: 1,
    resubmitted: ["S02"],
    reused: ["S01", "S03"],
    removed: [] as string[],
  };
  const pendingHtml = renderToStaticMarkup(
    <ReviewCard
      stage="script"
      version={2}
      revision={revision}
      onViewArtifact={() => {}}
    />,
  );
  assert.ok(pendingHtml.includes("剧本 v2"));
  assert.ok(pendingHtml.includes("待你审阅"));
  assert.ok(pendingHtml.includes("bg-pending-subtle"));
  assert.ok(pendingHtml.includes("打开"));
  assert.ok(!pendingHtml.includes("重交 S02"));
  assert.ok(!pendingHtml.includes("沿用 S01、S03"));
  assert.ok(!pendingHtml.includes("查看变更"));
  assert.ok(!pendingHtml.includes("查看并审阅"));

  const adoptedHtml = renderToStaticMarkup(
    <ReviewCard stage="board" version={1} decision="adopted" onViewArtifact={() => {}} />,
  );
  assert.ok(adoptedHtml.includes("分镜板 v1"));
  assert.ok(adoptedHtml.includes("已采用"));
  assert.ok(adoptedHtml.includes("bg-adopted-subtle"));
  assert.ok(adoptedHtml.includes("查看"));
  assert.ok(!adoptedHtml.includes("查看并审阅"));

  const replacedHtml = renderToStaticMarkup(
    <ReviewCard stage="story" version={1} isReplaced onViewArtifact={() => {}} />,
  );
  assert.ok(replacedHtml.includes("故事 v1"));
  assert.ok(replacedHtml.includes("已被取代"));
  assert.ok(replacedHtml.includes("打开"));
  assert.ok(!replacedHtml.includes("待你审阅"));

  // L2: 整行单一可访问 <button>，无嵌套按钮，高度 >= 32px (min-h-delivery-row) 且有焦点环
  for (const html of [pendingHtml, adoptedHtml, replacedHtml]) {
    assert.equal((html.match(/<button\b/g) ?? []).length, 1);
    assert.ok(html.includes("min-h-delivery-row"));
    assert.ok(html.includes("focus-visible:ring-2"));
  }
});

test("查看变更经 App/ChatPane 写入 openRequest 且 ReviewCard 为单行打开入口", () => {
  const card = readFileSync(join(here, "../src/features/chat/components/ReviewCard.tsx"), "utf8");
  assert.ok(card.includes('onViewArtifact?.(stage, version, "preview")'));

  const pane = readFileSync(join(here, "../src/features/chat/components/ChatPane.tsx"), "utf8");
  assert.ok(pane.includes("view?: ArtifactViewMode"));

  const app = readFileSync(join(here, "../src/app/App.tsx"), "utf8");
  assert.ok(app.includes("view?: ArtifactViewMode"));
  assert.ok(app.includes("...(view === undefined ? {} : { view })"));

  // 模拟 handleViewArtifact → openRequest → openArtifactTab
  const opened = openArtifactInState(defaultTabsState(), {
    stage: "script",
    version: 2,
    view: "compare",
  });
  const tab = opened.tabs.find(item => item.kind === "artifact" && item.stage === "script");
  assert.ok(tab && tab.kind === "artifact");
  assert.equal(tab.view, "compare");
});

test("openArtifactTab 初始视图参数写入标签且不破坏旧调用", () => {
  const opened = openArtifactInState(defaultTabsState(), {
    stage: "script",
    version: 2,
    view: "compare",
  });
  const tab = opened.tabs.find(t => t.kind === "artifact" && t.stage === "script");
  assert.ok(tab && tab.kind === "artifact");
  assert.equal(tab.view, "compare");
  assert.equal(tab.viewEpoch, 1);

  const again = openArtifactInState(opened, { stage: "script", view: "preview" });
  const tab2 = again.tabs.find(t => t.kind === "artifact" && t.stage === "script");
  assert.ok(tab2 && tab2.kind === "artifact");
  assert.equal(tab2.view, "preview");
  assert.equal(tab2.viewEpoch, 2);

  const legacy = openArtifactInState(defaultTabsState(), { stage: "story", version: 1 });
  const legacyTab = legacy.tabs.find(t => t.kind === "artifact" && t.stage === "story");
  assert.ok(legacyTab && legacyTab.kind === "artifact");
  assert.equal(legacyTab.view, "preview");
  assert.equal(legacyTab.version, 1);
});
