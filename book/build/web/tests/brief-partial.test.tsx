import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { validateBrief } from "../../src/contracts/brief.js";
import { createLocalServer } from "../../src/server/index.js";
import { fixture, packageRoot } from "../../src/testing/fixtures.js";
import { BriefView } from "../src/features/brief/components/BriefView.js";
import { BriefForm } from "../src/features/brief/components/BriefForm.js";
import { normalizeBrief } from "../src/features/brief/lib/normalize-brief.js";
import { applyQuestionAnswer, saveQuestionAnswer } from "../src/features/brief/lib/draft-answer.js";
import { emptyBrief, sanitizeBriefForSave, setStringList } from "../src/features/brief/lib/draft.js";
import { briefQuery, briefVersionQuery } from "../src/features/brief/lib/queries.js";
import { acceptSuggestion } from "../src/features/brief/lib/source.js";

const sparse = () => ({ genre: "悬疑短片", sources: { genre: "suggested" as const } });

test("稀疏简报归一化可查看编辑，来源保持缺省", () => {
  const normalized = normalizeBrief(sparse());
  assert.deepEqual(normalized.must_include, []);
  assert.deepEqual(normalized.avoid, []);
  assert.equal(normalized.audience, "");
  assert.equal(normalized.sources.audience, undefined);
  assert.equal(normalized.sources.must_include, undefined);
  assert.equal(normalized.sources.avoid, undefined);
  assert.match(renderToStaticMarkup(<BriefView brief={normalized} />), /悬疑短片/);
  assert.match(renderToStaticMarkup(<BriefForm value={normalized} onChange={() => {}} />), /添加/);
});

test("起草后直接采用答案可保存，不发送归一化空值和默认时长", () => {
  const answered = applyQuestionAnswer(normalizeBrief(sparse()), "结局？", "保留悬念");
  const body = sanitizeBriefForSave(answered);
  assert.deepEqual(body, { genre: "悬疑短片", must_include: ["结局？：保留悬念"],
    sources: { genre: "suggested", must_include: "user" } });
  assert.doesNotThrow(() => validateBrief(body));
});

test("查看态顶部显示缺失项，完整简报不显示提示", () => {
  const brief = normalizeBrief(sparse());
  const html = renderToStaticMarkup(<BriefView brief={brief} missingRequired={["受众", "主题"]} />);
  assert.match(html, /未填写：受众、主题/);
  assert.ok(html.indexOf("未填写") < html.indexOf("创作"));
  assert.ok(!renderToStaticMarkup(<BriefView brief={brief} missingRequired={[]} />).includes("未填写"));
});

test("空白保存不补用户输入，明确清空的数组和已接受字段仍保留", () => {
  assert.deepEqual(sanitizeBriefForSave(emptyBrief()), { sources: {} });
  const edited = setStringList(acceptSuggestion(normalizeBrief(sparse()), "genre"), "avoid", []);
  const body = sanitizeBriefForSave(edited);
  assert.deepEqual(body, { genre: "悬疑短片", avoid: [], sources: { genre: "accepted", avoid: "user" } });
  assert.doesNotThrow(() => validateBrief(body));
});

test("起草后直接采用答案发送 PUT 成功，当前和历史的完整度分别显示", async t => {
  const f = fixture(), id = f.project.id;
  const app = createLocalServer({ root: packageRoot, store: f.store });
  try {
    f.store.briefDrafts.save(id, "钥匙", { genre: "悬疑短片", questions: [] });
    const base = await app.listen(0), nativeFetch = globalThis.fetch;
    const requests: Array<{ method?: string; body: unknown }> = [];
    t.mock.method(globalThis, "fetch", (input: string, init?: RequestInit) => {
      requests.push({ method: init?.method, body: init?.body ? JSON.parse(String(init.body)) : null });
      return nativeFetch(new URL(input, base), init);
    });
    const signal = new AbortController().signal;
    const first = await briefQuery(id).queryFn({ signal });
    assert.deepEqual(first.missing_required, ["受众", "目标时长", "主题", "必须包含", "避免"]);
    const saved = await saveQuestionAnswer(id, first.brief, "结局？", "保留悬念");
    assert.equal(saved.current_version, 2);
    assert.deepEqual(requests.filter(r => r.method === "PUT"), [{ method: "PUT", body: {
      genre: "悬疑短片", must_include: ["结局？：保留悬念"], sources: { genre: "suggested", must_include: "user" },
    } }]);
    const current = await briefQuery(id).queryFn({ signal });
    assert.deepEqual(current.missing_required, ["受众", "目标时长", "主题", "避免"]);
    assert.match(renderToStaticMarkup(<BriefView brief={current.brief!} missingRequired={current.missing_required} />),
      /未填写：受众、目标时长、主题、避免/);
    const history = await briefVersionQuery(id, 1, 2).queryFn({ signal });
    assert.deepEqual(history.missing_required, first.missing_required);
    assert.equal(history.brief.sources.must_include, undefined);
  } finally { await app.close(); f.cleanup(); }
});
