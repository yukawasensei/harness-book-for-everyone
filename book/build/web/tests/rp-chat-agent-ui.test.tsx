import assert from "node:assert/strict";
import { test } from "node:test";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { UserMessage } from "../src/features/chat/components/UserMessage.js";
import { AssistantText } from "../src/features/chat/components/AssistantText.js";
import { ToolStepGroup } from "../src/features/chat/components/ToolStepGroup.js";
import { ToolStepRow } from "../src/features/chat/components/ToolStepRow.js";
import { DirectionsCard } from "../src/features/chat/components/DirectionsCard.js";
import { DirectionOptionItem } from "../src/features/chat/components/DirectionOptionItem.js";
import { ReviewCard } from "../src/features/chat/components/ReviewCard.js";
import { RunStatusBar } from "../src/features/chat/components/RunStatusBar.js";
import { Composer } from "../src/features/chat/components/Composer.js";
import { SystemNotice } from "../src/features/chat/components/SystemNotice.js";
import { ChatPane } from "../src/features/chat/components/ChatPane.js";
import { AgentOrb } from "../src/components/common/AgentOrb.js";
import { ToolCallCard } from "../src/features/chat/components/ToolCallCard.js";
import { Button } from "../src/components/ui/button.js";

test("AgentOrb: 渲染 14px(sm) 与 20px(md) 两档、role=status、支持 reducedMotion", () => {
  const smHtml = renderToStaticMarkup(<AgentOrb size="sm" aria-label="正在处理" />);
  assert.ok(smHtml.includes('width="14"'));
  assert.ok(smHtml.includes('height="14"'));
  assert.ok(smHtml.includes('role="status"'));
  assert.ok(smHtml.includes('aria-label="正在处理"'));
  assert.ok(smHtml.includes("text-primary"));

  const mdHtml = renderToStaticMarkup(<AgentOrb size="md" />);
  assert.ok(mdHtml.includes('width="20"'));
  assert.ok(mdHtml.includes('height="20"'));

  const reducedHtml = renderToStaticMarkup(<AgentOrb reducedMotion={true} />);
  assert.ok(reducedHtml.includes('data-reduced-motion="true"'));
});

test("UserMessage: 采用 text-sm 正文与 text-2xs tabular-nums 时间戳", () => {
  const html = renderToStaticMarkup(
    <UserMessage text="修改故事结尾" at="2026-11-12T10:00:00Z" />,
  );
  assert.ok(html.includes("text-sm"));
  assert.ok(html.includes("text-2xs"));
  assert.ok(html.includes("tabular-nums"));
  assert.ok(html.includes("bg-secondary/70"));
});

test("AssistantText: 细竖线光标常亮、标题 text-ui、正文 text-sm 新行高", () => {
  const streamingHtml = renderToStaticMarkup(
    <AssistantText text="正在输出中" streaming at="2026-11-12T10:00:00Z" />,
  );
  assert.ok(streamingHtml.includes("w-[2px]"));
  assert.ok(streamingHtml.includes("h-[1.1em]"));
  assert.ok(streamingHtml.includes("bg-foreground"));
  assert.ok(!streamingHtml.includes("animate-pulse"));
  assert.ok(!streamingHtml.includes("bg-primary ml-1 inline-block h-3.5 w-1.5"));
  assert.ok(streamingHtml.includes("text-ui"));
  assert.ok(streamingHtml.includes("text-2xs tabular-nums"));
  assert.ok(streamingHtml.includes("leading-[1.65]"));

  const finishedHtml = renderToStaticMarkup(
    <AssistantText text="已输出完毕" streaming={false} />,
  );
  assert.ok(!finishedHtml.includes("w-[2px]"));
  assert.ok(finishedHtml.includes("已输出完毕"));
  assert.ok(!streamingHtml.includes("lucide-bot"));
  assert.ok(streamingHtml.includes("织影助手"));
});

test("ToolStepGroup: 无框、运行态使用 AgentOrb 与流光文字、短句展示；完成态中性灰收折", () => {
  const runningGroup = {
    id: "g-run",
    title: "正在编写故事…",
    status: "running" as const,
    rejectedCount: 0,
    steps: [{ id: "s1", name: "write_story", displayName: "编写故事", shortSummary: "构思开篇", status: "running" as const }],
  };
  const runHtml = renderToStaticMarkup(createElement(ToolStepGroup, { group: runningGroup }));
  // 运行态 AgentOrb 指示器（全中栏统一加载态，无 animate-ping）
  assert.ok(runHtml.includes('aria-label="正在执行步骤"'));
  assert.ok(!runHtml.includes("animate-ping"));
  // 流光渐变文字
  assert.ok(runHtml.includes("bg-gradient-to-r"));
  assert.ok(runHtml.includes("animate-pulse"));
  // 短句展示
  assert.ok(runHtml.includes("编写故事：构思开篇"));
  // 无框：不包含 border-border/50
  assert.ok(!runHtml.includes("border-border/50"));

  const completedGroup = {
    id: "g-done",
    title: "已完成 2 步",
    status: "success" as const,
    rejectedCount: 0,
    steps: [
      { id: "s1", name: "read_upstream", displayName: "读取上游产物", status: "success" as const },
      { id: "s2", name: "write_story", displayName: "编写故事", status: "success" as const },
    ],
  };
  const doneHtml = renderToStaticMarkup(createElement(ToolStepGroup, { group: completedGroup, duration: "1.2s", defaultOpen: true }));
  assert.ok(doneHtml.includes("处理了 2 步"));
  assert.ok(doneHtml.includes("· 1.2s"));
  assert.ok(doneHtml.includes("text-2xs"));
  assert.ok(doneHtml.includes("tabular-nums"));
  assert.ok(doneHtml.includes("text-muted-foreground"));
  // 展开后左侧细线串起各步
  assert.ok(doneHtml.includes("border-l"));
  assert.ok(doneHtml.includes("border-border/40"));

  const noDurationHtml = renderToStaticMarkup(createElement(ToolStepGroup, { group: completedGroup }));
  assert.ok(noDurationHtml.includes("处理了 2 步"));
  assert.ok(!noDurationHtml.includes("· 0s"));
  assert.ok(!noDurationHtml.includes("· 0.0s"));
  assert.equal((noDurationHtml.match(/· /g) ?? []).length, 0);
});

test("Button / ToolCallCard loading：统一 AgentOrb，不再用 Loader2", () => {
  const buttonHtml = renderToStaticMarkup(<Button loading>按此方向写故事</Button>);
  assert.ok(buttonHtml.includes('role="presentation"'));
  assert.ok(buttonHtml.includes('width="14"'));
  assert.ok(buttonHtml.includes("aria-busy=\"true\""));
  assert.ok(!buttonHtml.includes("lucide-loader-2"));
  assert.ok(!buttonHtml.includes("animate-spin"));

  const cardHtml = renderToStaticMarkup(
    <ToolCallCard name="write_draft" label="提交草稿" status="running" args={{}} />,
  );
  assert.ok(cardHtml.includes("执行中"));
  assert.ok(cardHtml.includes('role="presentation"') || cardHtml.includes("viewBox=\"0 0 20 20\""));
  assert.ok(!cardHtml.includes("lucide-loader-2"));
  assert.ok(!cardHtml.includes("animate-spin"));
});

test("ToolStepGroup: group.duration 完成态显示用时，缺省不显示", () => {
  const withDuration = {
    id: "g-dur",
    title: "已完成 1 步",
    status: "success" as const,
    rejectedCount: 0,
    duration: "2.8s",
    steps: [{ id: "s1", name: "write_draft", displayName: "提交草稿", status: "success" as const }],
  };
  const html = renderToStaticMarkup(createElement(ToolStepGroup, { group: withDuration }));
  assert.ok(html.includes("处理了 1 步"));
  assert.ok(html.includes("· 2.8s"));
});

test("ToolStepRow: 可点行 ≥32px、text-ui 工具名、运行态用 AgentOrb（替换 Loader2）、完成态 check", () => {
  const runningStep = {
    id: "r0",
    name: "write_scene",
    displayName: "提交单场剧本",
    status: "running" as const,
  };
  const runningHtml = renderToStaticMarkup(createElement(ToolStepRow, { step: runningStep }));
  assert.ok(runningHtml.includes('aria-label="正在执行"'));
  assert.ok(!runningHtml.includes("lucide-loader-2"));

  const step = {
    id: "r1",
    name: "write_scene",
    displayName: "提交单场剧本",
    status: "success" as const,
    shortSummary: "S01",
    args_summary: '{"scene_id":"S01"}',
    startedAt: "2026-11-12T10:00:00.000Z",
    endedAt: "2026-11-12T10:00:01.400Z",
  };
  const html = renderToStaticMarkup(createElement(ToolStepRow, { step }));
  assert.ok(html.includes("min-h-[32px]"));
  assert.ok(html.includes("text-ui"));
  assert.ok(html.includes("lucide-check-circle-2"));
  assert.ok(html.includes("size-3"));
  assert.ok(html.includes("1.4s"));
});

test("DirectionOptionItem: 标题 text-ui medium、描述 text-xs muted、单选圆圈 14px", () => {
  const option = {
    option_id: "D1" as const,
    title: "填满时刻表",
    logline: "与修表师为失约时间争执",
    protagonist_choice: "公开告别",
    ending: "走向新生",
    brief_fit: "契合度高",
    risk: "节奏较慢",
  };
  const selectedHtml = renderToStaticMarkup(
    createElement(DirectionOptionItem, { option, selected: true, readOnly: false, isChosen: false }),
  );
  assert.ok(selectedHtml.includes("text-ui font-medium"));
  assert.ok(selectedHtml.includes("text-xs text-muted-foreground"));
  assert.ok(selectedHtml.includes("size-3.5"));
  assert.ok(selectedHtml.includes("duration-fast"));
});

test("ReviewCard: 高度 40px (min-h-delivery-row)、text-ui、图标 size-4 一致", () => {
  const normalHtml = renderToStaticMarkup(
    <ReviewCard stage="story" version={2} onViewArtifact={() => {}} />,
  );
  assert.ok(normalHtml.includes("min-h-delivery-row"));
  assert.ok(normalHtml.includes("text-ui"));
  assert.ok(normalHtml.includes("size-4"));
  assert.ok(normalHtml.includes("打开"));
  assert.ok(!normalHtml.includes("border-primary text-primary hover:bg-primary"));

  const replacedHtml = renderToStaticMarkup(
    <ReviewCard stage="story" version={1} isReplaced onViewArtifact={() => {}} />,
  );
  assert.ok(replacedHtml.includes("min-h-delivery-row"));
  assert.ok(replacedHtml.includes("text-ui"));
  assert.ok(replacedHtml.includes("size-4"));
  assert.ok(replacedHtml.includes("已被取代"));
});

test("RunStatusBar: 安静的一行、带 AgentOrb 加载指示与用时，停止留在输入框", () => {
  const html = renderToStaticMarkup(
    <RunStatusBar stage="story" duration="2.5s" onAbort={() => {}} />,
  );
  assert.ok(html.includes("正在编写故事…"));
  assert.ok(html.includes('aria-label="正在编写故事"'));
  assert.ok(!html.includes("animate-ping"));
  assert.ok(html.includes("2.5s"));
  assert.ok(!html.includes("bg-primary/5 border border-primary/20 rounded-lg px-3.5 py-2.5"));
  assert.doesNotMatch(html, /<button/);
});

test("SystemNotice: 阶段推进(info)去卡片框与 ⓘ，保持轻量单行；警告/错误类保持警示色但无大灰框", () => {
  const infoHtml = renderToStaticMarkup(
    <SystemNotice type="info" title="开始设定集" />,
  );
  assert.ok(infoHtml.includes("开始设定集"));
  assert.ok(infoHtml.includes("text-muted-foreground"));
  // 去卡片框、去 ⓘ (Info) 图标
  assert.ok(!infoHtml.includes("lucide-info"));
  assert.ok(!infoHtml.includes("shadow-xs"));
  assert.ok(!infoHtml.includes("rounded-lg border"));

  const errorHtml = renderToStaticMarkup(
    <SystemNotice type="error" title="服务响应超时" message="请稍后重试" />,
  );
  assert.ok(errorHtml.includes("text-destructive-text"));
  assert.ok(errorHtml.includes("lucide-circle-alert"));
  assert.ok(errorHtml.includes("服务响应超时"));
  assert.ok(errorHtml.includes("请稍后重试"));
});

test("Composer: 聚焦环与胶囊标签、发送与停止按钮同位置同尺寸(size-8)、停止为中性次级样式无红色大块", () => {
  const html = renderToStaticMarkup(
    <Composer
      value="写故事"
      onChange={() => {}}
      onSend={() => {}}
      revision={{ projectId: "p1", threadId: "t1", stage: "story", version: 2, diagnosis: { diagnosisId: "d1", issueIds: ["i1"] } }}
      onClearRevision={() => {}}
    />,
  );
  assert.ok(html.includes("rounded-xl"));
  assert.ok(html.includes("focus-within:border-ring/70"));
  assert.ok(html.includes("rounded-md"));
  assert.ok(html.includes("bg-running-subtle"));
  assert.ok(html.includes("active:scale-[0.96]"));
  assert.ok(html.includes("移除诊断问题"));
  assert.ok(html.includes("size-8"));
  assert.ok(html.includes("lucide-arrow-up"));

  const runningHtml = renderToStaticMarkup(
    <Composer
      value=""
      onChange={() => {}}
      onSend={() => {}}
      running
      onAbort={() => {}}
    />,
  );
  // 停止按钮高 32px (h-8)、方块图标、可见「停止」二字
  assert.ok(runningHtml.includes("h-8"));
  assert.ok(runningHtml.includes("lucide-square"));
  assert.ok(runningHtml.includes("active:scale-[0.96]"));
  assert.ok(runningHtml.includes("<span>停止</span>"));
  assert.ok(!runningHtml.includes("sr-only"));
  // 中性描边/次级样式，无红色突兀大块
  assert.ok(!runningHtml.includes("border-destructive"));
  assert.ok(!runningHtml.includes("text-destructive"));
});

test("ChatPane: 时间线条目间距 20px (space-y-chat-item)", () => {
  const html = renderToStaticMarkup(
    <ChatPane
      items={[{ kind: "user_message", id: "u1", text: "你好", at: "2026-11-12T10:00:00Z" }]}
      placeholder="说说你的想法"
      onSend={() => {}}
    />,
  );
  assert.ok(html.includes("space-y-chat-item"));
});

test("M2: ChatPane 停止提示明确标为已停止，采用中性样式，并提供继续按钮与可选检查运行记录入口", () => {
  const html = renderToStaticMarkup(
    <ChatPane
      items={[
        { kind: "run", id: "r1", at: "2026-11-12T10:00:00Z", run_id: "r1", stage: "bible", status: "interrupted", stop_reason: "aborted" },
        { kind: "assistant_note", id: "n1", at: "2026-11-12T10:00:00Z", notice_kind: "interrupted", text: "设定集运行已中断，已停下。请检查运行记录后重试。" },
      ]}
      placeholder="说说你的想法"
      onSend={() => {}}
    />,
  );
  assert.ok(html.includes("已停止"));
  assert.ok(!html.includes("请检查运行记录后重试"));
  assert.ok(!html.includes("border-destructive"));
  assert.ok(!html.includes("text-destructive"));
  assert.ok(html.includes("border-border"));
  assert.ok(html.includes("text-muted-foreground"));
  assert.match(html, />继续</);

  const withChecksHtml = renderToStaticMarkup(
    <ChatPane
      items={[
        { kind: "run", id: "r1", at: "2026-11-12T10:00:00Z", run_id: "r1", stage: "bible", status: "interrupted", stop_reason: "aborted" },
        { kind: "assistant_note", id: "n1", at: "2026-11-12T10:00:00Z", notice_kind: "interrupted", text: "设定集运行已中断，已停下。请检查运行记录后重试。" },
      ]}
      placeholder="说说你的想法"
      onSend={() => {}}
      onOpenRunChecks={() => {}}
    />,
  );
  assert.match(withChecksHtml, />检查运行记录</);
});

test("M3: EmptyState 示例卡具备可见焦点环（ring token）", async () => {
  const { EmptyState } = await import("../src/features/chat/components/EmptyState.js");
  const html = renderToStaticMarkup(<EmptyState onSelectPrompt={() => {}} />);
  assert.match(html, /focus-visible:ring-2 focus-visible:ring-ring/);
});
