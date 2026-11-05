import { createStageSession, type StageSessionOptions } from "../agent/session.js";
import { fakeStream } from "../testing/fake-model.js";
import type { BriefSuggestion } from "../contracts/brief-draft.js";

/** 固定离线建议，不把任意点子解释成已确认作者意图。 */
export const DEMO_BRIEF_SUGGESTION: BriefSuggestion = {
  genre: "悬疑短片", target_minutes: 3, max_locations: 1, max_characters: 2,
  theme: "通过一次选择呈现人物的变化",
  visual_style: { palette: "以冷灰为主，只保留一处暖色", lighting: "用一盏台灯照亮关键道具，背景保持暗部" },
  questions: [
    { question: "希望故事展开到多大体量？", options: ["三分钟单室短片", "十分钟多场短片"], recommended_index: 0 },
    { question: "结尾是否揭开关键事物的来历？", options: ["保留来历悬念，完成人物选择", "揭开来历，给出明确答案"], recommended_index: 0 },
  ],
};
export async function createDemoBriefDraftSession(options: StageSessionOptions) {
  const session = await createStageSession({ ...options, model: { provider: "ollama", id: "qwen3.8:27b" } });
  session.agent.streamFunction = fakeStream(session.model!, [{ call: "suggest_brief", args: DEMO_BRIEF_SUGGESTION,
    text: "我先起草一组待确认的简报建议，并列出两个会影响体量和结局的问题。演示使用固定建议，请确认后再继续。" }], { delayMs: 300 }).fn;
  return session;
}
