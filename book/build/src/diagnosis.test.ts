import assert from "node:assert/strict";
import { test } from "node:test";
import { validateDiagnosis } from "./contracts/diagnosis.js";

const issue = { issue_id: "I01", dimension: "structure", location: "beats[2]", quote: "转折", problem: "缺少选择", cause: "转折由偶然推动", fix: "让主角主动选择", severity: "major" };
const diagnosis = () => ({ summary: "需要明确转折", read_scope: [{ stage: "story", version: 1 }], issues: [issue] });

test("诊断契约：阶段维度、严重度、12 条上限、闭合字段、连续编号与中文错误", () => {
  assert.doesNotThrow(() => validateDiagnosis("story", diagnosis()));
  assert.doesNotThrow(() => validateDiagnosis("story", { ...diagnosis(), issues: [] }));
  for (const changed of [{ dimension: "filmability" }, { severity: "critical" }, { score: 5 }, { issue_id: "I02" }])
    assert.throws(() => validateDiagnosis("story", { ...diagnosis(), issues: [{ ...issue, ...changed }] }), /诊断/);
  assert.throws(() => validateDiagnosis("story", { ...diagnosis(), issues: Array(13).fill(issue) }), /诊断/);
  assert.throws(() => validateDiagnosis("story", { ...diagnosis(), score: 5 }), /诊断/);
});

test("引用边界：本场子串与空白规范化通过；不存在位置、错引、未读上游拒绝", async () => {
  const { DiagnosisReader } = await import("./agent/diagnosis-reader.js");
  const { fixture, sample } = await import("./testing/fixtures.js");
  const f = fixture();
  try {
    f.store.writeDraft(f.project.id, "story", sample("story")); f.store.adopt(f.project.id, "story", 1);
    const script = sample("script");
    script.scenes[0].summary = "程禾  停下\n等待";
    f.store.writeDraft(f.project.id, "script", script);
    const reader = new DiagnosisReader(f.store, f.project.id, "script", 1);
    assert.throws(() => reader.validate({ summary: "检查", issues: [{ ...issue, location: "S01", quote: "程禾 停下 等待" }] }), /未读/);
    reader.readTarget();
    assert.doesNotThrow(() => reader.validate({ summary: "检查", issues: [{ ...issue, location: "S01", quote: "程禾 停下 等待" }] }));
    for (const changed of [{ location: "S99" }, { quote: "并不存在" }])
      assert.throws(() => reader.validate({ summary: "检查", issues: [{ ...issue, location: "S01", quote: "程禾", ...changed }] }), /位置|原文/);
    const upstream = { ...issue, location: "story@1:beats[2]", quote: sample("story").beats[2] };
    assert.throws(() => reader.validate({ summary: "检查", issues: [upstream] }), /未读/);
    // 后来的采用不应改变被评版本的上游。
    f.store.writeDraft(f.project.id, "story", { ...sample("story"), title: "后来版本" });
    f.store.adopt(f.project.id, "story", 2, true);
    assert.equal(reader.readUpstream("story").version, 1);
    assert.doesNotThrow(() => reader.validate({ summary: "检查", issues: [upstream] }));
    assert.deepEqual(reader.read_scope, [{ stage: "script", version: 1 }, { stage: "story", version: 1 }]);
    assert.throws(() => reader.readUpstream("bible"), /上游/);
    assert.throws(() => reader.validate({ summary: "检查", issues: [], read_scope: [] }), /诊断/);
  } finally { f.cleanup(); }
});

test("四阶段限定维度；镜号/场号/设定编号/字段路径按实际值定位，不把 JSON 键当原文", async () => {
  const { DiagnosisReader } = await import("./agent/diagnosis-reader.js");
  const { fixture, sample } = await import("./testing/fixtures.js");
  const { assembleBoard, boardInput } = await import("./contracts/board.js");
  const f = fixture();
  try {
    for (const stage of ["story", "script", "bible"] as const) {
      f.store.writeDraft(f.project.id, stage, sample(stage)); f.store.adopt(f.project.id, stage, 1);
    }
    const board = assembleBoard(boardInput(sample("board")), sample("script"), sample("bible"));
    f.store.writeDraft(f.project.id, "board", board);
    for (const [stage, dimension, location, quote] of [
      ["story", "appeal", "beats[2]", sample("story").beats[2]],
      ["script", "character", "S02.lines[0].text", sample("script").scenes[1].lines[0].text],
      ["bible", "character", "C01.appearance", sample("bible").characters[0].appearance],
      ["board", "filmability", board.shots[1].shot_id, board.shots[1].action],
      ["board", "usability", "S02", board.shots.find(s => s.scene_id === "S02")!.final_prompt],
    ] as const) {
      const reader = new DiagnosisReader(f.store, f.project.id, stage, 1); reader.readTarget();
      assert.doesNotThrow(() => reader.validate({ summary: "检查", issues: [{ ...issue, dimension, location, quote }] }));
      assert.throws(() => reader.validate({ summary: "检查", issues: [{ ...issue, dimension, location, quote: "scene_id" }] }), /原文/);
    }
    const reader = new DiagnosisReader(f.store, f.project.id, "story", 1); reader.readTarget();
    for (const location of ["__proto__.title", "constructor.name", "beats[-1]", "beats[999]", "story@2:title"])
      assert.throws(() => reader.validate({ summary: "检查", issues: [{ ...issue, location, quote: "任意" }] }), /位置|未读/);
  } finally { f.cleanup(); }
});
