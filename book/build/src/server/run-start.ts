import type { Stage } from "../contracts/index.js";
import type { ResumeChoice } from "../project/checkpoints.js";
import type { ProjectStore } from "../project/store.js";
import { assertRunnable } from "../workflow/index.js";
import { DiagnosisReader } from "../agent/diagnosis-reader.js";
import { stagePrompt } from "../agent/prompts.js";
import { validation } from "./http.js";
import { DEFAULT_THREAD_ID } from "../project/threads.js";

export interface RunOptions {
  confirmed?: boolean; staging?: ResumeChoice; autoAfter?: Stage; threadId?: string; diagnosisVersion?: number; briefDraftIdea?: string;
}
export function validateRun(store: ProjectStore, id: string, stage: Stage, reviseFrom: number | undefined, options: RunOptions) {
  validation(() => {
    store.threads.get(id, options.threadId ?? DEFAULT_THREAD_ID);
    if (options.briefDraftIdea !== undefined) {
      if (stage !== "story" || reviseFrom !== undefined || options.staging || options.autoAfter || options.diagnosisVersion !== undefined)
        throw new Error("简报起草不能同时写稿、诊断、续跑或自动推进");
      if (typeof options.briefDraftIdea !== "string" || !options.briefDraftIdea.trim() || options.briefDraftIdea.length > 8000) throw new Error("点子需为 1–8000 字文本");
      return;
    }
    if (options.diagnosisVersion !== undefined) {
      if (reviseFrom !== undefined || options.staging || options.autoAfter) throw new Error("诊断不能同时写稿、续跑或自动推进");
      new DiagnosisReader(store, id, stage, options.diagnosisVersion);
      return;
    }
    assertRunnable(store.load(id).stages, stage); stagePrompt(stage);
    if (store.load(id).stages[stage].adopted_version !== null && !options.confirmed) throw new Error("已采用阶段再次运行需要二次确认");
    const saved = ["script", "board"].includes(stage) ? store.readStaging(id, stage) : null;
    if (saved?.snapshot.finalized_version === null && !options.staging) throw new Error("存在暂存，请选择从暂存继续或重新开始");
    if (options.staging === "resume") store.assertStagingCurrent(id, stage, reviseFrom);
    if (reviseFrom !== undefined) store.revisionContext(id, stage, reviseFrom);
  });
}
