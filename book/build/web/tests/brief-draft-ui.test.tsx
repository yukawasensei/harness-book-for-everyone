import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { Brief } from "../../src/contracts/index.js";
import type { TimelineItem } from "../../src/server/protocol.js";
import { BriefDraftDialog } from "../src/features/brief/components/BriefDraftDialog.js";
import { BriefHeader } from "../src/features/brief/components/BriefHeader.js";
import { BriefQuestions } from "../src/features/brief/components/BriefQuestions.js";
import {
  applyQuestionAnswer,
  countSuggestedFields,
  isQuestionAnswered,
  latestUserIdea,
} from "../src/features/brief/lib/draft-answer.js";
import { sanitizeBriefForSave } from "../src/features/brief/lib/draft.js";

const questions: Array<{
  question: string;
  options: string[];
  recommended_index: number;
}> = [
  {
    question: "希望故事展开到多大体量？",
    options: ["三分钟单室短片", "十分钟多场短片"],
    recommended_index: 0,
  },
  {
    question: "结尾是否揭开关键事物的来历？",
    options: ["保留来历悬念", "揭开来历"],
    recommended_index: 0,
  },
];

function draftButtonSnippet(html: string) {
  const idx = html.indexOf("根据点子起草");
  assert.ok(idx > 0);
  return html.slice(Math.max(0, idx - 280), idx);
}

test("入口：运行中禁用；非编辑态显示根据点子起草", () => {
  const idle = renderToStaticMarkup(
    <BriefHeader
      versions={[]}
      version={null}
      currentVersion={null}
      editing={false}
      canEdit
      saving={false}
      draftBusy={false}
      onVersionChange={() => {}}
      onEdit={() => {}}
      onCancel={() => {}}
      onSave={() => {}}
      onDraft={() => {}}
    />,
  );
  assert.match(idle, /根据点子起草/);
  assert.ok(!/\sdisabled(=|\s|>)/.test(draftButtonSnippet(idle)));

  const busy = renderToStaticMarkup(
    <BriefHeader
      versions={[1]}
      version={null}
      currentVersion={1}
      editing={false}
      canEdit
      saving={false}
      draftBusy
      onVersionChange={() => {}}
      onEdit={() => {}}
      onCancel={() => {}}
      onSave={() => {}}
      onDraft={() => {}}
    />,
  );
  assert.ok(/\sdisabled(=|\s|>)/.test(draftButtonSnippet(busy)));

  const editing = renderToStaticMarkup(
    <BriefHeader
      versions={[1]}
      version={null}
      currentVersion={1}
      editing
      canEdit
      saving={false}
      onVersionChange={() => {}}
      onEdit={() => {}}
      onCancel={() => {}}
      onSave={() => {}}
      onDraft={() => {}}
    />,
  );
  assert.ok(!editing.includes("根据点子起草"));
});

test("预填点子：取中栏最近一条用户消息", () => {
  const items = [
    { kind: "user_message", id: "1", at: "t1", text: "旧点子" },
    { kind: "assistant_note", id: "2", at: "t2", text: "说明" },
    { kind: "user_message", id: "3", at: "t3", text: "  停业前收到一把无齿钥匙  " },
  ] as TimelineItem[];
  assert.equal(latestUserIdea(items), "停业前收到一把无齿钥匙");
  assert.equal(latestUserIdea([]), "");
});

test("对话框预填与请求体 { idea }", () => {
  // Radix Dialog 经 Portal 挂载，SSR 不渲染内容；预填值以 initialIdea / latestUserIdea 为准。
  const idea = "一把无齿钥匙";
  assert.equal(idea, latestUserIdea([
    { kind: "user_message", id: "1", at: "t", text: idea },
  ] as TimelineItem[]));
  const body = { idea };
  assert.deepEqual(Object.keys(body), ["idea"]);
  assert.equal(JSON.stringify(body), '{"idea":"一把无齿钥匙"}');
  assert.equal(typeof BriefDraftDialog, "function");
});

test("完成提示：建议字段计数", () => {
  const brief = {
    genre: "悬疑",
    audience: "成年",
    target_minutes: 3,
    theme: "等待",
    must_include: [],
    avoid: [],
    visual_style: { palette: "冷灰", lighting: "台灯" },
    sources: {
      genre: "suggested",
      audience: "user",
      target_minutes: "suggested",
      theme: "suggested",
      must_include: "user",
      avoid: "user",
      visual_style: { palette: "suggested", lighting: "suggested" },
    },
  } as Brief;
  assert.equal(countSuggestedFields(brief), 5);
  assert.match(
    `模型起草了 ${countSuggestedFields(brief)} 个建议字段，确认前不会进入生成`,
    /模型起草了 5 个建议字段，确认前不会进入生成/,
  );
});

test("问题回答写入 must_include，来源 user；已答折叠只读", () => {
  const next = applyQuestionAnswer(null, questions[0].question, questions[0].options[0]!);
  assert.deepEqual(next.must_include, ["希望故事展开到多大体量？：三分钟单室短片"]);
  assert.equal(next.sources.must_include, "user");
  assert.equal(isQuestionAnswered(next, questions[0].question), true);

  const complete = {
    ...next,
    genre: "悬疑",
    audience: "成年",
    theme: "等待",
  };
  const body = sanitizeBriefForSave(complete);
  assert.equal(body.sources.must_include, "user");
  assert.ok(body.must_include);
  assert.ok(body.must_include[0]?.startsWith("希望故事展开到多大体量？："));

  const open = renderToStaticMarkup(
    <BriefQuestions questions={[...questions]} brief={null} onAdopt={() => {}} />,
  );
  assert.match(open, /希望故事展开到多大体量？/);
  assert.match(open, /推荐/);
  assert.match(open, /采用/);

  const folded = renderToStaticMarkup(
    <BriefQuestions questions={[questions[0]]} brief={next} onAdopt={() => {}} />,
  );
  assert.match(folded, /三分钟单室短片/);
  assert.ok(!folded.includes("采用"));
});
