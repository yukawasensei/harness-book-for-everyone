import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCreativeCases } from './creative/cases.js';
import { invoke, type Runtime } from './creative/call.js';
import { fixture, packageRoot } from './testing/fixtures.js';

test('直出与工序循环实际发送 Ollama 可识别的 max_tokens，禁止无效 max_completion_tokens', async t => {
  const f = fixture();
  const requests: Record<string, unknown>[] = [];
  t.mock.method(globalThis, 'fetch', async (_url: unknown, init: RequestInit) => {
    requests.push(JSON.parse(String(init.body)));
    const chunks = [
      { id: 'offline', model: 'qwen3.8:27b', choices: [{ index: 0, delta: { role: 'assistant', content: '完成' }, finish_reason: null }] },
      { id: 'offline', model: 'qwen3.8:27b', choices: [{ index: 0, delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 2, total_tokens: 12 } },
    ];
    return new Response(chunks.map(c => `data: ${JSON.stringify(c)}\n\n`).join('') + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
  });
  try {
    const runtime: Runtime = { root: packageRoot, store: f.store, id: f.project.id,
      spec: loadCreativeCases(packageRoot)[0], calls: [],
      options: { fake: false, model: { provider: 'ollama', id: 'qwen3.8:27b' }, maxTokens: 8192 } };
    const direct = await invoke(runtime, 'story', 'single', { prompt: '离线请求参数测试', direct: { system: '离线测试', fakeText: '' } });
    assert.equal(direct.stop_reason, 'stop', direct.errors.join('\n'));
    await invoke(runtime, 'story', 'stage', { prompt: '离线请求参数测试' });
    assert.equal(requests.length, 2);
    for (const payload of requests) {
      assert.equal(payload.max_tokens, 8192);
      assert.equal(payload.max_completion_tokens, undefined);
    }
    assert.ok(runtime.calls.every(c => (c.model_config as { maxTokens: number }).maxTokens === 8192));
  } finally { f.cleanup(); }
});
