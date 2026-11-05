import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ProjectDetail } from "../../src/server/protocol.js";
import { initialWorkflow } from "../../src/workflow/index.js";
import { CopyTextButton } from "../src/components/common/CopyTextButton.js";
import { BibleImpactNotice } from "../src/features/artifacts/components/BibleImpactNotice.js";
import { BoardPreview } from "../src/features/artifacts/components/board/BoardPreview.js";
import { BoardPromptSection } from "../src/features/artifacts/components/board/BoardPromptSection.js";
import { BoardShotCard } from "../src/features/artifacts/components/board/BoardShotCard.js";
import { BoardToolbar } from "../src/features/artifacts/components/board/BoardToolbar.js";
import { MOCK_BIBLE, MOCK_BOARD } from "../src/features/artifacts/components/board/mock-data.js";
import { queryKeys } from "../src/lib/api/query-keys.js";

test("蓝绿短图例仅在分镜板顶部各出现一次", () => {
  const html = renderToStaticMarkup(<BoardPreview board={MOCK_BOARD} bible={MOCK_BIBLE} />);
  assert.equal(html.split("蓝＝AI 写的").length - 1, 1);
  assert.equal(html.split("绿＝设定集原样带入").length - 1, 1);
  for (const shot of MOCK_BOARD.shots) {
    const card = renderToStaticMarkup(<BoardShotCard shot={shot} bible={MOCK_BIBLE} />);
    const text = card.replace(/<[^>]*>/g, "");
    assert.doesNotMatch(text, /蓝色：|绿色：|蓝＝|绿＝/);
    assert.match(card, /class="prompt-model/);
    assert.match(card, /class="prompt-injected/);
  }
});

test("镜头代码仅悬停显示，场镜号、名称和实体编号保留常显", () => {
  const shot = MOCK_BOARD.shots[0];
  const html = renderToStaticMarkup(<BoardShotCard shot={shot} bible={MOCK_BIBLE} />);
  const text = html.replace(/<[^>]*>/g, "");
  assert.match(text, /第 1 场 · 第 1 镜/);
  assert.match(text, /旧候船亭/);
  assert.match(text, /程禾/);
  assert.match(text, /蓝色机械计时器/);
  assert.ok(!text.includes(shot.shot_id), "镜头代码不应常显");
  assert.ok(html.includes(`title="${shot.shot_id}"`), "镜头代码应可悬停查看");
  for (const id of [shot.location_id, ...shot.character_ids, ...shot.prop_ids]) {
    assert.ok(text.includes(`(${id})`), `${id} 应常显`);
    assert.ok(html.includes(`class="font-mono text-2xs text-muted-foreground">(${id})</span>`), "实体编号保留灰色等宽小字");
  }
  assert.ok(html.includes(`id="${shot.shot_id}"`), "保留镜头锚点");
});

test("设定名称缺失时仍保留实体编号供引用检查", () => {
  const shot = MOCK_BOARD.shots[0];
  for (const bible of [null, { ...MOCK_BIBLE, characters: [] }]) {
    const html = renderToStaticMarkup(<BoardShotCard shot={shot} bible={bible} />);
    const text = html.replace(/<[^>]*>/g, "");
    for (const id of shot.injected_ids) {
      assert.ok(text.includes(id), `${id} 在名称缺失时仍可见`);
    }
    assert.ok(html.includes('class="font-mono text-xs text-muted-foreground">C01</span>'));
  }
});

test("复制仍传递完整原始提示词，空注入不出现绿色块", () => {
  const shot = MOCK_BOARD.shots[0];
  const section = BoardPromptSection({ shotId: shot.shot_id, shotPart: shot.shot_part, finalPrompt: shot.final_prompt });
  const header = section.props.children[0];
  const copy = header.props.children.find((child: React.ReactElement) => child.type === CopyTextButton);
  assert.equal(copy.props.text, shot.final_prompt);
  assert.equal(copy.props.label, "复制提示词");
  const html = renderToStaticMarkup(<BoardPromptSection shotId={shot.shot_id} shotPart={shot.shot_part} finalPrompt={`[镜头] ${shot.shot_part}`} />);
  assert.doesNotMatch(html, /class="prompt-injected/);
});

test("导出仍支持回调或指定项目版本，缺少来源时禁用", () => {
  const render = (props: Partial<React.ComponentProps<typeof BoardToolbar>>) => renderToStaticMarkup(<BoardToolbar board={MOCK_BOARD} {...props} />);
  for (const props of [{ onExport: () => {} }, { projectId: "p", version: 1 }]) {
    const html = render(props);
    assert.match(html, /导出分镜板/);
    assert.doesNotMatch(html, /disabled=""/);
  }
  assert.match(render({}), /disabled=""/);
});

test("同版本无变化时隐藏影响分析，真实变化与未知来源仍显示", () => {
  const client = new QueryClient();
  const project: ProjectDetail = {
    format_version: 2, id: "p", title: "分镜", stages: initialWorkflow(),
    updated_at: "2026-11-05T00:00:00Z", running: null, last_run: null,
    run_blocked_reasons: { story: null, script: null, bible: null, board: null },
    version_metadata: { bible: { 2: { revision: { revise_from: 1, resubmitted: [], reused: [], removed: [] } } } },
  };
  const render = (impact: NonNullable<ProjectDetail["bible_impact"]>, stage: "board" | "bible") => {
    client.setQueryData(queryKeys.bibleImpact("p", 2, undefined, 1), impact);
    return renderToStaticMarkup(<QueryClientProvider client={client}>
      <BibleImpactNotice project={{ ...project, bible_impact: impact }} stage={stage} version={2} />
    </QueryClientProvider>);
  };
  try {
    for (const stage of ["board", "bible"] as const) {
      assert.equal(render({ unknown: false, from: 1, to: 1, changes: [], shots: [] }, stage), "");
      const changed = render({ unknown: false, from: 1, to: 2, changes: [{ id: "C01", name: "程禾", fields: ["appearance"] }], shots: ["S01-01"] }, stage);
      assert.match(changed, /设定集 v1 → v2/);
      assert.match(changed, /程禾（C01）：外观/);
      assert.match(changed, /受影响镜头：S01-01/);
      assert.match(render({ unknown: true, from: null, to: 2, changes: [], shots: [] }, stage), /未知来源/);
    }
  } finally {
    client.clear();
  }
});
