import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStageSession } from './agent/session.js';
import { runStage } from './agent/run.js';
import { fixture, packageRoot, sample } from './testing/fixtures.js';
import { withModelCompatibility } from './agent/model.js';
import type { Model } from '@earendil-works/pi-ai';

test('阶段、诊断与直接调用发送 max_tokens=8192 和显式关闭思考参数', async t => {
  const f = fixture(), requests: Record<string, unknown>[] = [];
  t.mock.method(globalThis, 'fetch', async (_url: unknown, init: RequestInit) => {
    requests.push(JSON.parse(String(init.body)));
    const chunks = [
      { id: 'offline', choices: [{ index: 0, delta: { role: 'assistant', content: '完成' }, finish_reason: null }] },
      { id: 'offline', choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] },
    ];
    return new Response(chunks.map(c => `data: ${JSON.stringify(c)}\n\n`).join('') + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
  });
  try {
    f.store.writeDraft(f.project.id, 'story', sample('story'));
    f.store.adopt(f.project.id, 'story', 1);
    f.store.writeDraft(f.project.id, 'script', sample('script'));
    for (const diagnosisVersion of [undefined, 1]) {
      const session = await createStageSession({ root: packageRoot, store: f.store, projectId: f.project.id,
        stage: 'script', diagnosisVersion, model: { provider: 'ollama', id: 'qwen3.8:27b' } });
      try {
        const suppliedLimits: unknown[] = [], stream = session.agent.streamFunction;
        session.agent.streamFunction = (m, context, options) => {
          suppliedLimits.push(options?.maxTokens);
          return stream(m, context, options);
        };
        const result = await runStage(session, f.store, f.project.id, 'script');
        assert.equal(result.stop_reason, diagnosisVersion ? 'no_diagnosis' : 'no_draft', result.errors.join('\n'));
        assert.deepEqual(suppliedLimits, [undefined]);
        // 调用方不覆盖预算；包内 Qwen 默认值须通过真实 SDK 进入请求。
        assert.equal(requests.at(-1)!.max_tokens, 8192);
        assert.equal(session.model!.maxTokens, 8192);
        assert.equal(session.model!.contextWindow, 32768);
        assert.equal(requests.at(-1)!.max_completion_tokens, undefined);
        assert.equal(requests.at(-1)!.reasoning_effort, 'none');
        // 创作对照的直接调用同样必须关闭服务端思考。
        if (!diagnosisVersion) {
          await session.modelRuntime.completeSimple(session.model!, {
            messages: [{ role: 'user', content: '完成', timestamp: Date.now() }],
          }, { maxTokens: 8192 });
          assert.equal(requests.at(-1)!.reasoning_effort, 'none');
          assert.equal(requests.at(-1)!.max_tokens, 8192);
        }
      } finally { session.dispose(); }
    }
    assert.equal(requests.length, 3);
  } finally { f.cleanup(); }
});

test('兼容映射仅作用于 Ollama 的 openai-completions，其他 provider/API 原样返回', () => {
  const model: Model<'openai-completions'> = { id: 'offline', name: 'offline', provider: 'other-provider',
    api: 'openai-completions', baseUrl: 'https://example.invalid/v1', reasoning: false, input: ['text'],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 32768, maxTokens: 2048,
    compat: { maxTokensField: 'max_completion_tokens', supportsDeveloperRole: false } };
  assert.equal(withModelCompatibility(model), model);
  const otherApi = { ...model, provider: 'ollama', api: 'openai-responses' as const };
  assert.equal(withModelCompatibility(otherApi), otherApi);
  const ollama = { ...model, provider: 'ollama' };
  const configured = withModelCompatibility(ollama);
  assert.deepEqual(configured, { ...ollama, compat: { ...ollama.compat, maxTokensField: 'max_tokens' } });
  assert.equal(ollama.compat?.maxTokensField, 'max_completion_tokens');
});
