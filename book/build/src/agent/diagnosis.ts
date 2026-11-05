import { defineTool, type AgentSession } from "@earendil-works/pi-coding-agent";
import { Type } from "@earendil-works/pi-ai";
import type { Stage } from "../contracts/index.js";
import { DiagnosisSubmissionSchema, type DiagnosisSubmission } from "../contracts/diagnosis.js";
import { briefBlock } from "../contracts/brief-input.js";
import { inputBlock } from "../contracts/input-block.js";
import { STAGE_DIMENSIONS } from "../project/ratings.js";
import type { ProjectStore } from "../project/store.js";
import { DiagnosisReader } from "./diagnosis-reader.js";

export const DIAGNOSIS_PROMPT = `你是独立诊断者，不是作者。这是人触发的版本诊断，不是第五工序。结果仅参考，不评分，不采用，不改产物。
先检查已确认项目简报是否被违反；优先检查因果、人物选择和场景功能，最后才看措辞。
分镜诊断可引用 purpose（如 S01-01.purpose），检查景别与运镜是否服务该镜传递的信息或情绪、同场相邻意图是否雷同；旧板缺此字段时不臆造创作理由。
先 read_version 读被评版本；涉及上游须 read_upstream 读取被评版本实际依据的历史版本。只能就实际已读范围下结论；不得声称未读部分全片无矛盾。
每条问题给位置、原文引用、具体问题、病因、可执行处方及严重度。没有问题提交空 issues，不凑数；不能提交数值评分。
location 用故事字段名（如 beats[2]）、场号 S02、镜号 S02-01 或设定编号 C01，也可加字段路径（如 S02.lines[0].text）。
引用上游必须用 stage@version:位置（如 story@1:beats[2]）；quote 必须是该位置的原文子串。read_scope 由 Harness 记录，不可自报。
提交失败时按工具的中文错误修正引用；成功提交即结束，后续返工由人选择问题触发。`;

export class DiagnosisTask extends DiagnosisReader {
  submission: DiagnosisSubmission | null = null;
  readonly prompt: string;
  constructor(store: ProjectStore, id: string, stage: Stage, version: number) {
    super(store, id, stage, version);
    const project = store.load(id);
    this.prompt = `请诊断 ${stage} v${version}。先读原文，最多 8 轮响应。`
      + briefBlock(store.readBrief(id).brief, project.brief?.current_version ?? null)
      + inputBlock("诊断目标", { stage, version, dimensions: STAGE_DIMENSIONS[stage] });
  }
  tools() {
    const result = (details: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(details) }], details });
    return [defineTool({
      name: "read_version", label: "读被评版本 / Read version", description: "只读本次诊断指定的完整历史产物，记录实际读取范围。",
      parameters: Type.Object({}, { additionalProperties: false }),
      execute: async () => result(this.readTarget()),
    }), defineTool({
      name: "read_upstream", label: "读诊断上游 / Read upstream", description: "只读被评版本来源中的上游历史版本，成功读取才记入 read_scope。",
      parameters: Type.Object({ stage: Type.String() }, { additionalProperties: false }),
      execute: async (_callId, params) => result(this.readUpstream(params.stage)),
    }), defineTool({
      name: "submit_diagnosis", label: "提交诊断 / Submit diagnosis", description: `提交问题清单；不改产物、人工评分或审阅状态。diagnosis 契约：${JSON.stringify(DiagnosisSubmissionSchema)}`,
      parameters: Type.Object({ diagnosis: Type.Unknown() }, { additionalProperties: false }),
      execute: async (_callId, params) => {
        if (this.submission) throw new Error("本次诊断已提交");
        this.submission = this.validate(params.diagnosis);
        return result({ submitted: true, issues: this.submission.issues.length, read_scope: this.read_scope, notice: "仅参考" });
      },
    })];
  }
}
const tasks = new WeakMap<AgentSession, DiagnosisTask>();
export const sessionDiagnosis = (session: AgentSession) => tasks.get(session);
export const setSessionDiagnosis = (session: AgentSession, task: DiagnosisTask) => tasks.set(session, task);
