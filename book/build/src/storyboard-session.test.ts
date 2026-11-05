import { assembleBoard, boardInput } from "./contracts/board.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { getCurrentTools, getCurrentSystemPrompt } from "@earendil-works/pi-ai";
import { validateBoardSceneInput } from "./contracts/index.js";
import { createStageSession } from "./agent/session.js";
import { BOARD_PROMPT } from "./agent/prompts.js";
import { runStage, STAGE_TURN_LIMITS } from "./agent/run.js";
import { createDemoSession } from "./server/demo.js";
import { fakeStream, type Turn } from "./testing/fake-model.js";
import { fixture, packageRoot, sample } from "./testing/fixtures.js";
import { translateValidationError } from "../web/src/lib/format/validation-errors.js";

function ready() {
  const f = fixture();
  for (const stage of ["story", "script", "bible"] as const) {
    f.store.writeDraft(f.project.id, stage, sample(stage)); f.store.adopt(f.project.id, stage, 1);
  }
  return f;
}
const group = (id = "S01", board = sample("board")) => ({ scene_id: id, shots: boardInput(board).shots.filter(shot => shot.scene_id === id) });

async function sessionFixture(turns: Turn[]) {
  const f = ready();
  const session = await createStageSession({ root: packageRoot, store: f.store, projectId: f.project.id, stage: "board", model: { provider: "ollama", id: "qwen3.8:27b" } });
  const fake = fakeStream(session.model!, turns); session.agent.streamFunction = fake.fn;
  return { ...f, session, fake, cleanup: () => { session.dispose(); f.cleanup(); } };
}

test("分镜会话仅四工具与原创模板；两个引用拒绝后修正，待审阅且未自动采用", async () => {
  const f = await sessionFixture([
    { call: "read_upstream", args: { stage: "script" } }, { call: "read_upstream", args: { stage: "bible" } },
    { call: "write_scene_shots", args: { scene: { ...group(), shots: [{ ...group().shots[0], prop_ids: ["P99"] }] } } },
    { call: "write_scene_shots", args: { scene: { ...group(), shots: [{ ...group().shots[0], character_ids: ["C03"] }] } } },
    ...["S03", "S02", "S01"].map(id => ({ call: "write_scene_shots", args: { scene: group(id) } })),
    { call: "finalize_draft", args: {} }, { text: "请审阅" },
  ]);
  try {
    const result = await runStage(f.session, f.store, f.project.id, "board");
    assert.equal(result.stop_reason, "draft_written"); assert.equal(result.errors.length, 2);
    assert.deepEqual(f.store.readVersion(f.project.id, "board", 1), sample("board"));
    assert.equal(f.store.load(f.project.id).stages.board.status, "pending_review");
    for (const context of f.fake.contexts) {
      assert.equal(getCurrentSystemPrompt(context.messages), BOARD_PROMPT);
      assert.match(getCurrentSystemPrompt(context.messages), /camera 只写机位与运镜，景别只放 shot_size/);
      assert.match(getCurrentSystemPrompt(context.messages), /直呼其名.*一位人物.*另一位.*另一侧的人/);
      assert.deepEqual(getCurrentTools(context.messages).map(t => t.name).sort(), ["finalize_draft", "read_upstream", "remove_scene_shots", "write_scene_shots"]);
    }
  } finally { f.cleanup(); }
});

test("分镜修改预装指定旧版，只交 S02，其余镜头逐字沿用并保存修改记录", async () => {
  const revised = group("S02"); revised.shots[0].camera = "轻轻推近";
  const f = await sessionFixture([{ call: "write_scene_shots", args: { scene: revised } }, { call: "finalize_draft", args: {} }, { text: "请审阅" }]);
  try {
    f.store.writeDraft(f.project.id, "board", sample("board"));
    const other = sample("board"); other.shots[0].camera = "其他候选";
    f.store.writeDraft(f.project.id, "board", assembleBoard(boardInput(other), sample("script"), sample("bible")));
    f.store.requestChanges(f.project.id, "board", 1, "只改 S02");
    const result = await runStage(f.session, f.store, f.project.id, "board", "", undefined, 1);
    assert.equal(result.stop_reason, "draft_written"); assert.deepEqual(result.errors, []);
    const board = f.store.readVersion(f.project.id, "board", 3);
    for (const id of ["S01", "S03"]) assert.deepEqual(group(id, board), group(id));
    assert.deepEqual(group("S02", board), revised);
    assert.deepEqual(f.store.readVersion(f.project.id, "board", 1), sample("board"));
    const changes = { revise_from: 1, resubmitted: ["S02"], reused: ["S01", "S03"], removed: [] };
    assert.deepEqual(result.scene_changes, changes);
    assert.deepEqual(f.store.load(f.project.id).version_metadata?.board?.[3].revision, changes);
    assert.match(JSON.stringify(f.session.sessionManager.getEntries()), /stage_run_end.*scene_changes/);
  } finally { f.cleanup(); }
});

test("分镜未汇总及中断不出版本，达到阶段预算记录 max_turns", async () => {
  for (const mode of ["no_finalize", "abort", "budget"] as const) {
    const f = await sessionFixture(mode === "budget" ? Array.from({ length: 26 }, () => ({ call: "write_scene_shots", args: { scene: group() } })) : [{ call: "write_scene_shots", args: { scene: group() } }, { text: "停止" }]);
    const abort = new AbortController();
    try {
      if (mode === "abort") f.session.subscribe(e => { if (e.type === "tool_execution_end") abort.abort(); });
      const result = await runStage(f.session, f.store, f.project.id, "board", "", abort.signal);
      assert.equal(result.stop_reason, { no_finalize: "no_draft", abort: "aborted", budget: "max_turns" }[mode]);
      assert.deepEqual(f.store.load(f.project.id).stages.board.versions, []);
      if (mode === "budget") assert.equal(f.fake.contexts.length, STAGE_TURN_LIMITS.board);
      assert.match(JSON.stringify(f.session.sessionManager.getEntries()), /in_progress/);
    } finally { f.cleanup(); }
  }
});

test("分镜可读预览按场分组、名称及 ID、景别机位动作时长，拒绝消息为中文", async () => {
  const { ArtifactPreview } = await import(new URL("../web/src/features/artifacts/components/ArtifactPreview.tsx", import.meta.url).href);
  const html = renderToStaticMarkup(createElement(ArtifactPreview, { stage: "board", value: sample("board"), bible: sample("bible") }));
  for (const text of ["S01 分镜", "S02 分镜", "S03 分镜", "机位", "动作", "全景", "180", "原始 JSON"]) assert.ok(html.includes(text), text);
  assert.match(html, /程禾<\/span><span[^>]*>\(C01\)/);
  assert.match(html, /旧候船亭<\/span><span[^>]*>\(L01\)/);
  assert.match(html, /橙色空白磁片<\/span><span[^>]*>\(P02\)/);
  for (const change of [{ prop_ids: ["P99"] }, { character_ids: ["C03"] }]) {
    try { validateBoardSceneInput({ scene_id: "S01", shots: [{ ...boardInput(sample("board")).shots[0], ...change }] }, sample("script"), sample("bible")); assert.fail(); }
    catch (error) { assert.match(translateValidationError((error as Error).message), /S01-01.*请/); }
  }
});

test("离线演示兼容老站长，分镜两次拒绝后可采用；修改只交 S02", async () => {
  const f = fixture();
  try {
    for (const stage of ["story", "script", "bible", "board"] as const) {
      const session = await createDemoSession({ root: packageRoot, store: f.store, projectId: f.project.id, stage });
      try {
        // 同一静态演示序列去掉等待；业务工具保持真实执行。
        const story = sample("story"); story.logline += "老站长";
        story.beats = story.beats.map(beat => beat.replaceAll("麦冬", "老站长何望"));
        if (stage === "story") session.agent.streamFunction = fakeStream(session.model!, [{ call: "write_draft", args: { artifact: story } }, { text: "请审阅" }]).fn;
        const result = await runStage(session, f.store, f.project.id, stage);
        assert.equal(result.stop_reason, "draft_written");
        if (stage === "board") assert.equal(result.errors.length, 3);
      } finally { session.dispose(); }
      if (stage !== "board") f.store.adopt(f.project.id, stage, 1);
    }
    assert.ok(JSON.stringify(f.store.readVersion(f.project.id, "board", 1)).includes("何望"));
    f.store.requestChanges(f.project.id, "board", 1, "只改 S02");
    const session = await createDemoSession({ root: packageRoot, store: f.store, projectId: f.project.id, stage: "board", reviseFrom: 1 });
    try {
      const result = await runStage(session, f.store, f.project.id, "board", "", undefined, 1);
      assert.deepEqual(result.errors, []);
      assert.deepEqual(result.scene_changes?.resubmitted, ["S02"]);
    } finally { session.dispose(); }
    assert.equal(f.store.adopt(f.project.id, "board", 2).stages.board.status, "adopted");
  } finally { f.cleanup(); }
});

test("分镜引用以采用版本为准，不读取更晚未采用的剧本或设定集候选", () => {
  const f = fixture();
  try {
    for (const stage of ["story"] as const) {
      f.store.writeDraft(f.project.id, stage, sample(stage)); f.store.adopt(f.project.id, stage, 1);
    }
    f.store.writeDraft(f.project.id, "script", sample("script"));
    const laterScript = sample("script"); laterScript.scenes.pop();
    f.store.writeDraft(f.project.id, "script", laterScript);
    f.store.adopt(f.project.id, "script", 1);
    f.store.writeDraft(f.project.id, "bible", sample("bible"));
    const laterBible = sample("bible"); laterBible.props[0].id = "P99";
    f.store.writeDraft(f.project.id, "bible", laterBible);
    f.store.adopt(f.project.id, "bible", 1);
    f.store.writeDraft(f.project.id, "board", sample("board"));
    const board = sample("board"); board.shots[0].prop_ids = ["P99"];
    assert.throws(() => f.store.writeDraft(f.project.id, "board", board), /P99/);
    assert.deepEqual(f.store.load(f.project.id).stages.board.versions, [1]);
  } finally { f.cleanup(); }
});
