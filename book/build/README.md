# 第二篇 · 织影 / Part II · Reelloom

第一篇用小实验讲 harness 的闸门；第二篇把这些闸门接成短片文本创作工具“织影”：把一个短片项目建成真实本地 Markdown 工作区（`brief.md`、`story.md`、`script/`、`bible/`、`board/` 与只读 `board/compiled/`），由通用 Agent 借助内置 Skill 和受限文件工具自主协作，在文件契约、路径沙箱、提问／交稿停靠与快照防覆盖等硬边界内产出完整分镜板。本包与 [`book/harness/`](../harness/) 独立安装，十章共用当前代码（旧四道固定流水线版本保留在 `reelloom-pipeline-v1` 标签中）。

## 最短演示步骤

需要 Git、Node.js **22.19+**、npm，运行环境为 Linux / WSL。在 `book/build` 目录启动不请求真实模型的离线演示：

```bash
cd "$(git rev-parse --show-toplevel)/book/build"
npm install
HARNESS_DEMO=1 npm run dev
```

浏览器打开 **http://127.0.0.1:5173**（端口占用可用 `WEB_PORT=5273 API_PORT=3101 HARNESS_DEMO=1 npm run dev`，Ctrl+C 结束）：

1. **发想法**：在首页输入框输入一句短片想法并发送（也可用 `/` 或「技能」按钮指定内置技能）。
2. **选方向**：在底部「需要你的选择」提问卡选定一个方向（或按数字键 `1`–`4`）并点「确认选择」，生成工作区文件与派生分镜板。
3. **看改动并采用**：在右侧工作面板浏览、编辑或「对比」文件；在「待审交稿」卡片点「采用」打下快照，或点「要求修改」继续返工。
4. **导出分镜板**：打开只读的 `board/compiled/storyboard.md`，点顶部「导出」下载 Markdown 文档。

## 怎么读这一篇

- 每章先在织影离线演示里看一遍，再读这道把关怎么起作用，最后拿章末“照着做”需求卡交给自己的 AI 编程工具仿照实现。
- 十个正文章节各配有一个“关掉检查试一次”的练习，在 `book/build` 下运行：`npm run test:one -- <测试文件> '<测试名>'`。

## 章节目录

| 章 | 入口 | 本章关注的把关点 |
|---:|---|---|
| 1 | [工作区与文件契约](./chapters/p01.md) | 真实 Markdown 工作区、人机共编与单一真相契约 |
| 2 | [通用工具、路径沙箱与轮数刹车](./chapters/p02.md) | 持久 pi 会话、路径沙箱、只读目录保护与 48 轮上限 |
| 3 | [让 Agent 自己决定下一步](./chapters/p03.md) | 内置 Skill 替代硬路由，`ask_user` / `deliver` 显式停靠 |
| 4 | [改动可见、采用即快照与人工编辑防覆盖](./chapters/p04.md) | 每轮哈希与逐行 Diff、采用即快照、乐观锁防覆盖 |
| 5 | [上下文管理与额度配置](./chapters/p05.md) | 分段读取、4,000 字符截断与 128K / 8,192 窗口配置 |
| 6 | [按场分文件与写后校验自修](./chapters/p06.md) | `script/Sxx.md` 物理隔离与写后自动 `check` 自修 |
| 7 | [跨文件引用与设定一致性](./chapters/p07.md) | 设定集覆盖检查、分镜引用闸门与跨文件改名残留核对 |
| 8 | [固定外观由程序拼装](./chapters/p08.md) | `board/compiled/` 只读隔离、`assemble_board` 拼装与复核 |
| 9 | [来源追踪、过期只提示与零模型重拼装](./chapters/p09.md) | 输入哈希追踪、“待重拼”非阻塞提示与零模型重拼 |
| 10 | [评测验收与架构取舍：流水线 vs 通用 Agent](./chapters/p10.md) | 多步返工评测、POC 双轮实测与 `reelloom-pipeline-v1` 架构对照 |
| 附录 | [搬上云端之前](./chapters/appendix-cloud.md) | 多用户鉴权、目录隔离与每日配额 |

## 离线检查、真实模型与 CLI

在 `book/build` 执行离线检查、启动真实模型（默认 `ollama/qwen3.8:27b` 地址 `http://127.0.0.1:11434/v1`，或 `.env` 配置 `DEEPSEEK_API_KEY`）及 CLI 操作（首稿在网页选方向并生成后，停下 Web 服务再跑 `story`、`script`、`bible`、`board`；重跑或换版加 `--confirm`，未汇总暂存加 `--resume` 或 `--restart`）：

```bash
npm test
npm run typecheck
npm run lint
npm run build
NO_PROXY=127.0.0.1,localhost npm run dev
# MODEL_ID=deepseek/deepseek-flash npm run dev
PROJECT_ID=把项目ID粘贴到这里
npm start -- status "$PROJECT_ID"
cat "projects/$PROJECT_ID/artifacts/story/v1.json"
npm start -- adopt "$PROJECT_ID" story 1
NO_PROXY=127.0.0.1,localhost npm start -- run "$PROJECT_ID" script
```

## 评测与人工评分

结构回归（`reelloom-4stage-v2`，[显式关闭思考后的真实评测](./evals/runs/2026-11-11-4stage-v2-qwen-thinking-off.md) 4/4，已建立 [`evals/baselines/4stage-v2.json`](./evals/baselines/4stage-v2.json)，[上一轮 3/4 失败记录](./evals/runs/2026-11-11-4stage-v2-qwen.md)保留，保留 [`evals/baselines/4stage-v1.json`](./evals/baselines/4stage-v1.json) 与[真实评测对照](./evals/runs/compare-4stage-qwen-vs-deepseek.md)，签收见 [`src/eval/report.ts`](./src/eval/report.ts)）与四工序盲评（见 [`evals/creative/README.md`](./evals/creative/README.md)，盲评公开数据在 [`evals/creative/published/2026-11-05-qwen3.8-27b/`](./evals/creative/published/2026-11-05-qwen3.8-27b/README.md)，网页评分见[五档锚点](./evals/rubric.md)与[第 8 章](./chapters/p08.md)）：

```bash
EVAL_FAKE=1 npm run eval -- --repeat 3
npm run context:compare
MODEL_ID=ollama/qwen3.8:27b NO_PROXY=127.0.0.1,localhost npm run eval
EVAL_FAKE=1 npm run eval:creative
npm run eval:creative:score -- <run_dir>
npm run eval:creative:render -- <run_dir>
```

默认 `HARNESS_MODE=local` 无鉴权；`hosted` 模式通过 `HARNESS_ACCESS_TOKENS` 或 `HARNESS_ACCESS_TOKENS_FILE` 验令牌，按 `projects/<user>/<id>/` 隔离，默认并发 **1**、UTC 每日 **20** 次（`HARNESS_MAX_CONCURRENT`、`HARNESS_DAILY_RUNS`），详见[附录](./chapters/appendix-cloud.md)。

## 实现细节与回看第一篇

```text
book/build/
  src/contracts/ 四工序与简报/方向/诊断 schema、拼装与导出   src/workflow/ 依赖、状态与审阅规则
  src/project/   版本、简报、方向、诊断、来源、暂存与记录   src/agent/    提示、工具、会话与逐场提交
  src/creative/  连续创作配对盲评运行、重封包与计分         src/server/   REST、SSE、运行锁与 hosted 隔离
  src/cli.ts     new / status / run / adopt             web/src/      React 工作台前端
  examples/sample-project/ 《留给风的一格》静态样例          evals/        回归案例、基线与盲评套件
```
读取 [`pi-agent/models.json`](./pi-agent/models.json)（`contextWindow: 32768`，禁自动压缩；`qwen3.8:27b` 默认 `maxTokens: 8192`，`deepseek-flash` 默认 `2048`；[`src/agent/model.ts`](./src/agent/model.ts) 显式映射 `max_tokens`）。`project.json` 为 `format_version: 2`，`projects/` 勿提交。

Qwen 的 `reasoning: true` 声明模型支持思考，不代表本次启用思考。会话仍用 `thinkingLevel: "off"`；`supportsReasoningEffort: true` 与 `thinkingLevelMap.off: "none"` 让 SDK 实际发送 `reasoning_effort: "none"`，显式关闭 Ollama 服务端思考。只写 `reasoning: false` 会省略控制参数，不能覆盖服务端默认值。阶段、诊断和直接调用的请求体由 [`src/agent-model-compat.test.ts`](./src/agent-model-compat.test.ts) 核验。

| 故事 / 设定集 / 简报起草 / 诊断 | 剧本 | 分镜板 | 超限说明 |
|---:|---:|---:|---|
| 8 轮 | 20 轮 | 24 轮 | 超限停在 `max_turns`（提示“这次生成已到次数上限”） |

| `stop_reason` 分类 | 标识与含义 |
|---|---|
| 正常停靠 | `draft_written`（已交稿待审）、`directions_proposed`（等你选方向）、`brief_suggested`（简报完成）、`diagnosis_submitted`（诊断完成） |
| 异常与中断 | `no_draft`（只回文字未交稿）、`max_turns`（到次数上限）、`model_error` / `runtime_error`（错误）、`aborted`（取消）、`interrupted`（中断） |

### 回看第一篇：第一篇的闸门在织影里变成了什么

| 第一篇章节 | 那章的机制 | 织影里对应的机制 | 第二篇对应章节 |
|---|---|---|---|
| [第 2 章](../harness/chapters/ch02.md) | 统一运行循环与 `stop_reason` 裁决 | 受限执行、专属交稿工具与停机记录 | [第 2 章](./chapters/p02.md) |
| [第 3 章](../harness/chapters/ch03.md) | TypeBox 强校验与隔离本机配置 | 四工序契约校验，隔离全局扩展与配置 | [第 1 章](./chapters/p01.md)、[第 2 章](./chapters/p02.md) |
| [第 4 章](../harness/chapters/ch04.md) | 轮数硬刹车（`max_turns`）与超时 | 工序轮数硬上限与评测单案例超时 | [第 2 章](./chapters/p02.md)、[第 8 章](./chapters/p08.md) |
| [第 5 章](../harness/chapters/ch05.md) | 工具白名单与工作区路径沙箱 | 工序专属白名单与多用户目录路径校验 | [第 2 章](./chapters/p02.md)、[附录](./chapters/appendix-cloud.md) |
| [第 6 章](../harness/chapters/ch06.md) | 评测基线与自动化签字（sign-off） | 四工序独立结构回归评测与放行门禁 | [第 8 章](./chapters/p08.md) |
| [第 7 章](../harness/chapters/ch07.md) | 上下文预算刹车、截断与重试降级 | 剧本与分镜按场暂存汇总及参数容错解码 | [第 4 章](./chapters/p04.md)、[第 8 章](./chapters/p08.md) |
| [第 8 章](../harness/chapters/ch08.md) | 写入操作人机确认门（HITL） | 工序间人工审阅门（采用、修改、丢弃） | [第 3 章](./chapters/p03.md) |
| [第 9 章](../harness/chapters/ch09.md) | Token 消耗与耗时预算拦截 | 固定外观拼装、零模型重拼装与每日配额 | [第 6 章](./chapters/p06.md)、[第 7 章](./chapters/p07.md) |
| [第 10 章](../harness/chapters/ch10.md) | 多产物依赖、结构校验与原子停机 | 设定覆盖与分镜引用检查，暂存隔离正式版 | [第 4 章](./chapters/p04.md)、[第 5 章](./chapters/p05.md) |
| [第 11 章](../harness/chapters/ch11.md) | Trace 根因修复，拒绝率与完成率分立 | 评测拒绝数与完成率分立，机器与人工分层 | [第 8 章](./chapters/p08.md) |
