# 四工序 v2：显式关闭思考 / Explicit thinking-off evaluation

日期：2026-11-11。**真实 Qwen 评测 4/4 正常交稿，已建立 [`4stage-v2.json`](../baselines/4stage-v2.json)。** 这是用户授权的新一轮实验；[上一轮 3/4 失败记录](./2026-11-11-4stage-v2-qwen.md)及原始 trace 保留不动。

## 修复内容 / Configuration fix

上一轮会话已设置 `thinkingLevel: "off"`，但模型配置的 `reasoning: false`、`supportsReasoningEffort: false` 让 pi-ai 1.4.0 省略了思考控制参数。Ollama 因而采用服务端默认行为，分镜响应在 thinking 中耗尽 8192 token，没有交稿。

本次仅修复思考模式的协议映射：Qwen 声明 `reasoning: true`，启用 `supportsReasoningEffort: true`，并配置 `thinkingLevelMap: { "off": "none" }`。`reasoning: true` 是能力声明，会话仍为 off；SDK 实际发送 `reasoning_effort: "none"`。[Ollama 0.33.3 源码](https://raw.githubusercontent.com/ollama/ollama/v0.33.3/openai/openai.go)将该值映射为 `think: false`，省略字段则保留默认行为。

模型仍为 `ollama/qwen3.8:27b`，服务版本 0.33.3；单次 `max_tokens=8192`、上下文配置 32768、每案例超时 600 秒、repeat=1。固定上游、提示词、工具、轮数上限和检查标准均未改。没有提高预算、修改模型模板或增加提示词控制语句。

阶段、诊断和直接调用的实际 SDK 请求体由 [`agent-model-compat.test.ts`](../../src/agent-model-compat.test.ts) 检查。新增断言修复前失败（参数缺失），修复后通过；全量测试 581/581，无失败或跳过，typecheck 退出 0。

## 实测结果 / Observed results

在 `book/build` 执行一次，退出码 0：

```sh
UPDATE_BASELINE=1 EVAL_FAKE=0 MODEL_ID=ollama/qwen3.8:27b \
  NO_PROXY=127.0.0.1,localhost npm run eval -- --repeat 1
```

| 工序 / Stage | 结果 | stop_reason | 轮数 | 工具调用 / 拒绝 | 耗时（秒） | token |
|---|---|---|---:|---:|---:|---:|
| story | PASS | `draft_written` | 3 | 2 / 0 | 39.539 | 6,378 |
| script | PASS | `draft_written` | 7 | 6 / 0 | 37.452 | 18,935 |
| bible | PASS | `draft_written` | 5 | 5 / 2 | 43.401 | 19,324 |
| board | PASS | `draft_written` | 9 | 10 / 3 | 124.325 | 66,558 |

合计 244.717 秒、111,195 token（含重复输入和缓存读取）、23 次工具执行、5 次检查拒绝、12 次参数容错解码。被拒提交在原有轮数限制内修正后交稿；拒绝并未被跳过或改判通过。

24 条模型响应均没有 thinking 内容块，单次最大输出 1181 token。分镜已执行按场提交与汇总，生成有效版本；基线与本轮 `summary.json` 逐字节一致。

首次建立基线时还没有同系列历史基线可比较，因此原始报告为 `SIGN-OFF: STRUCTURE ONLY`，随后按既有门禁写入真实 v2 基线。不得将其改写成已经完成历史回归比较或人工质量签收。本次是固定夹具结构评测，不是连续创作盲评；单次成功也不能证明长期稳定性或成本收益。

## 证据 / Evidence

本地原始目录：`evals/runs/local/ollama-qwen3-8-27b/2026-11-11T03-53-08-809Z-e03cabe6/`。含案例 JSON、summary、report、项目与 sessions；原始会话未随公开摘要发布。

- `summary.json` SHA-256: `4d2795070adb09bb567e4864f35dff241df84fd2581b6d038e86457721ff3e9a`
- `board-draft-1.json` SHA-256: `8899bc0f60ba636df81526b50e855836d4654a980086d1f3585765618697e9ef`
- `report.md` SHA-256: `4d6d3992594259fed90144f006388dac7446b7530862d08797f34cfa10d5b2ee`

配置、提示词、固定夹具与评测代码哈希，连同检查结果，另存本地 `evals/runs/local/round-r-final-2026-11-11/thinking-off-provenance.json`；新日志为同目录 `eval-real-v2-thinking-off.log` 和 `tests-thinking-off.log`。上一轮 summary、board JSON、report 的哈希已复核，与失败摘要中记录一致。
