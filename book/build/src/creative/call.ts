import { normalizeContext, type Context } from "@earendil-works/pi-ai";
import { createWorkspaceSession } from "../agent-v2/session.js";
import type { ProjectWorkspace } from "../agent-v2/project.js";
import type { WorkspaceSkills } from "../agent-v2/skills.js";
import { fakeStream } from "../testing/fake-model.js";
import type { Stage } from "../contracts/index.js";
import type { CreativeCase } from "./cases.js";
import type { CallRecord, CreativeOptions } from "./types.js";

export interface Runtime {
  root: string; project: ProjectWorkspace; skills: WorkspaceSkills; spec: CreativeCase;
  options: CreativeOptions; calls: CallRecord[];
}

export async function invoke(r: Runtime, stage: Stage, purpose: string, input: {
  prompt: string; direct: { system: string; fakeText: string }; model?: { provider: string; id: string };
}) {
  const start = Date.now(), options = r.options;
  const unavailable = () => { throw new Error("直出评测不执行工具"); };
  const session = await createWorkspaceSession({ root: r.root, project: r.project, skills: r.skills,
    selected: input.model ?? options.model, offline: options.fake,
    turn: { source: unavailable, question: unavailable, deliver: unavailable } });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 600_000);
  const maxTokens = Math.min(options.maxTokens ?? 8192, session.model!.maxTokens);
  const model = session.model!;
  const context: Context = { systemPrompt: input.direct.system, messages: [{ role: "user", content: input.prompt, timestamp: Date.now() }] };
  const record: CallRecord = { stage, purpose, model: `${model.provider}/${model.id}`,
    model_config: { provider: model.provider, id: model.id, api: model.api, contextWindow: model.contextWindow, maxTokens, thinking: "off", maxRetries: 0 },
    input: [normalizeContext(context)], output: [], entries: [], model_calls: 1, duration_ms: 0,
    usage: null, stop_reason: "runtime_error", errors: [], tools: [], tool_calls: 0, rejected_calls: 0 };
  let text = "";
  try {
    const output = options.fake
      ? await fakeStream(model, [{ text: input.direct.fakeText }]).fn(model, normalizeContext(context), { signal: controller.signal }).result()
      : await session.modelRuntime.completeSimple(model, context, { maxTokens, maxRetries: 0, signal: controller.signal });
    record.output = [output]; record.usage = output.usage;
    record.stop_reason = output.stopReason;
    text = output.content.flatMap(part => part.type === "text" ? [part.text] : []).join("\n");
    if (output.errorMessage) record.errors.push(r.project.history.clean(output.errorMessage));
  } catch (error) {
    record.errors.push(r.project.history.clean(String(error)));
  } finally {
    clearTimeout(timer);
    if (controller.signal.aborted) record.stop_reason = "timeout";
    record.duration_ms = Date.now() - start;
    r.calls.push(record);
    session.dispose();
  }
  return { text, stop_reason: record.stop_reason, errors: record.errors };
}
