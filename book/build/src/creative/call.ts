import { normalizeContext, type Context, type AssistantMessage, type Usage } from '@earendil-works/pi-ai';
import { createStageSession } from '../agent/session.js';
import { runStage } from '../agent/run.js';
import { fakeStream } from '../testing/fake-model.js';
import { sumUsage } from '../eval/usage.js';
import type { ProjectStore } from '../project/store.js';
import type { Stage } from '../contracts/index.js';
import { fakeTurns } from './fake.js';
import type { CreativeCase } from './cases.js';
import type { CallRecord, CreativeOptions } from './types.js';

export interface Runtime {
  root: string; store: ProjectStore; id: string; spec: CreativeCase;
  options: CreativeOptions; calls: CallRecord[];
}
export async function invoke(r: Runtime, stage: Stage, purpose: string, input: {
  prompt: string; direct?: { system: string; fakeText: string }; version?: number; model?: { provider: string; id: string };
}) {
  const started = Date.now(), options = r.options;
  const session = await createStageSession({ root: r.root, store: r.store, projectId: r.id, stage,
    model: input.model ?? options.model, diagnosisVersion: purpose === 'diagnosis' ? input.version : undefined });
  session.settingsManager.setRetryEnabled(false);
  const contexts: unknown[] = [], outputs: AssistantMessage[] = [];
  const usages: Usage[] = [];
  let modelCalls = 0, toolCalls = 0, rejectedCalls = 0, stopReason = 'runtime_error', text = '';
  const errors: string[] = [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 600_000);
  const maxTokens = options.maxTokens ?? 8192;
  const model = session.model!;
  const unsubscribe = session.subscribe(event => {
    if (event.type === 'message_end' && event.message.role === 'assistant') {
      outputs.push(structuredClone(event.message)); usages.push(event.message.usage);
    }
  });
  try {
    if (input.direct) {
      const context: Context = { systemPrompt: input.direct.system, messages: [{ role: 'user', content: input.prompt, timestamp: Date.now() }] };
      contexts.push(normalizeContext(context)); modelCalls++;
      const output = options.fake
        ? await fakeStream(model, [{ text: input.direct.fakeText }]).fn(model, normalizeContext(context), { signal: controller.signal }).result()
        : await session.modelRuntime.completeSimple(model, context, { maxTokens, maxRetries: 0, signal: controller.signal });
      outputs.push(output); usages.push(output.usage); stopReason = output.stopReason;
      text = output.content.flatMap(c => c.type === 'text' ? [c.text] : []).join('\n');
      if (output.errorMessage) errors.push(output.errorMessage);
    } else {
      const stream = options.fake ? fakeStream(model, options.turns?.(stage, purpose) ?? fakeTurns(r.spec, stage, purpose)).fn : session.agent.streamFunction;
      session.agent.streamFunction = (m, context, config) => {
        modelCalls++; contexts.push(structuredClone(context));
        return stream(m, context, { ...config, maxTokens, maxRetries: 0 });
      };
      const result = await runStage(session, r.store, r.id, stage, input.prompt, controller.signal,
        purpose === 'revision' ? input.version : undefined, { confirmed: purpose === 'revision' });
      stopReason = result.stop_reason; errors.push(...result.errors);
      toolCalls = result.tool_calls; rejectedCalls = result.rejected_calls;
    }
  } catch (error) { errors.push(String(error)); }
  finally {
    clearTimeout(timer); unsubscribe();
    if (controller.signal.aborted) stopReason = 'timeout';
    // 白名单记录配置；绝不记录运行时认证 headers/env/API key。
    r.calls.push({ stage, purpose, model: `${model.provider}/${model.id}`,
      model_config: { provider: model.provider, id: model.id, api: model.api, contextWindow: model.contextWindow, maxTokens, thinking: 'off', retry: false, maxRetries: 0, timeout_ms: options.timeoutMs ?? 600_000 },
      input: contexts, output: outputs, entries: session.sessionManager.getEntries(), model_calls: modelCalls,
      duration_ms: Date.now() - started, usage: sumUsage(usages) ?? null, stop_reason: stopReason, errors,
      tools: input.direct ? [] : session.getActiveToolNames(), tool_calls: toolCalls, rejected_calls: rejectedCalls });
    session.dispose();
  }
  return { text, stop_reason: stopReason, errors };
}
