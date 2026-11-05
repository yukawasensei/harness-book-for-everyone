import type { StageSessionOptions } from "../agent/session.js";
import { createStageSession } from "../agent/session.js";
import { fakeStream, type Turn } from "../testing/fake-model.js";

/** 离线诊断也走真实工具校验；刻意错引一次后根据原文修正。 */
export async function createDemoDiagnosisSession(options: StageSessionOptions) {
  const target = options.store.readVersion(options.projectId, options.stage, options.diagnosisVersion!);
  const turns: Turn[] = [{ call: "read_version", args: {}, text: "先读这一版原文，诊断仅供参考，不修改作品。" }];
  if (options.stage === "script") {
    const scene = (target as { scenes: { scene_id: string; lines: { text: string }[] }[] }).scenes.find(s => s.scene_id === "S02");
    if (!scene) throw new Error("剧本诊断演示需要 S02");
    const issue = { issue_id: "I01", dimension: "structure", location: "S02", quote: scene.lines[0].text,
      problem: "等待的选择缺少明确意愿", cause: "人物把计时器作为开口的条件，主角尚未先征求对方意愿", fix: "让程禾先询问陆岑是否愿意讲述，再主动坐下等待", severity: "major" };
    turns.push({ call: "submit_diagnosis", args: { diagnosis: { summary: "第二场可明确人物选择", issues: [{ ...issue, quote: "这句原文并不存在。" }] } }, text: "提交一条可定位的问题。" },
      { call: "submit_diagnosis", args: { diagnosis: { summary: "第二场可明确人物选择", issues: [issue] } }, text: "刚才引用未通过原文校验，现在使用第二场实际原文重新提交。" });
  } else turns.push({ call: "submit_diagnosis", args: { diagnosis: { summary: "在本次已读范围内暂无有原文证据的问题", issues: [] } } });
  const session = await createStageSession({ ...options, model: { provider: "ollama", id: "qwen3.8:27b" } });
  session.agent.streamFunction = fakeStream(session.model!, turns, { delayMs: 100 }).fn;
  return session;
}
