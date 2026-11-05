# 第二篇 · 织影 / Part II · Reelloom

第一篇用小实验讲 harness 的闸门；第二篇把这些闸门接成短片文本创作工具“织影”：把一句想法按 **故事 → 剧本 → 设定集 → 分镜板**（`story → script → bible → board`）逐道推演成一页分镜板。模型按道交稿，每一步由人确认采用后才进入下一步，最终导出包含镜头意图、景别、运镜、动作、对白、时长与完整画面提示词的分镜板。

本包与 [`book/harness/`](../harness/) 独立安装。八章共用当前代码，不按章节切换标签；旧六工序版本保留在 `p2-*` 标签中。

## 最短演示步骤

需要 Git、Node.js **22.19+**、npm，运行环境为 Linux / WSL。在 `book/build` 目录启动不请求真实模型的离线演示：

```bash
cd "$(git rev-parse --show-toplevel)/book/build"
npm install
HARNESS_DEMO=1 npm run dev
```

浏览器打开 **http://127.0.0.1:5173**。页面顶部标出**离线演示 / 假模型**，用固定样例跑完完整把关流程：

1. **发想法**：在首页输入框输入一句短片想法并发送。若想先约定受众、时长或视觉风格，可点输入框下方的“补充项目简报（可选）”直接填写常用项并保存。
2. **选方向**：对话区出现「故事方向 v1」卡片，列出 3 个候选方向的编号、标题与一句差异（可点“展开详情”查看结局与风险）。选定一个方向点“按此方向写故事”（或点“跳过，直接写故事”），方向卡收成一行“已选方向：…”，开始生成故事第 1 版。
3. **审稿并推进**：新稿交出后右栏自动打开预览。先看内容，满意就点标签头的“采用并开始写剧本”，首次采用且无其他待审稿、下一道就绪时尝试推进（配额不足或启动失败保留采用并提示；历史换版后的待更新下游须显式返工）；不满意可点“要求修改”填写意见重跑，或在预览下方点“请模型诊断这一版”查看带原文引用的只读检查。
4. **导出分镜板**：依序确认剧本、设定集和分镜板。在分镜板顶部点“导出分镜板”下载 Markdown；四道工序全部采用后，底部输入框提示“全部完成。可以导出分镜板，或写下想改的地方”。

Ctrl+C 结束演示服务。若端口被占用，可指定端口启动，例如 `WEB_PORT=5273 API_PORT=3101 HARNESS_DEMO=1 npm run dev`。

## 章节目录

| 章 | 入口 | 本章关注的把关点 |
|---:|---|---|
| 1 | [先看成品](./chapters/p01.md) | 四道单向工序与产物填表契约 |
| 2 | [跑出第一份稿](./chapters/p02.md) | 受限工位工具白名单、实时进度与轮数刹车 |
| 3 | [让人签字把关](./chapters/p03.md) | 人工审阅门（采用、要求修改、丢弃）与带原稿改稿 |
| 4 | [长剧本拆开写](./chapters/p04.md) | 按场暂存、连续性检查与单场局部返工 |
| 5 | [角色道具先对上号](./chapters/p05.md) | 设定集覆盖检查与分镜镜头引用核对 |
| 6 | [外貌不用每次重写](./chapters/p06.md) | 程序原样拼装固定外观与简报风格 |
| 7 | [改一处，不用推倒重来](./chapters/p07.md) | 来源追踪、待更新提醒与零模型重新拼装 |
| 8 | [验好货再交稿](./chapters/p08.md) | 结构回归评测、连续创作配对盲评与人工评分 |
| 附录 | [搬上云端之前](./chapters/appendix-cloud.md) | 多用户鉴权、目录隔离与每日配额 |

## 离线检查与真实模型运行

以下命令均在 `book/build` 执行：

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

`npm test` 用假模型运行服务端与网页离线测试，覆盖契约校验、工具隔离、逐场暂存、审阅返工、分镜拼装、SSE 与多用户配额，不请求 Ollama 或 DeepSeek。

使用真实模型时，先按第一篇准备宿主机 Ollama（默认模型 `ollama/qwen3.8:27b`，地址 `http://127.0.0.1:11434/v1`），再启动：

```bash
NO_PROXY=127.0.0.1,localhost npm run dev
# 可选 DeepSeek（先复制 .env.example 为 .env 并填入 DEEPSEEK_API_KEY）：
# MODEL_ID=deepseek/deepseek-flash npm run dev
```

断线后页面自动重连并同步进度；服务重启会将未完成运行标为 `interrupted`，不会自行请求模型。Web 运行期间不要用 CLI 修改同一项目。

## 用 CLI 跑后续工序

首稿请在网页完成（新项目写故事前需在网页选定或跳过故事方向，CLI 无方向选择命令，直接跑新项目 `story` 会在提出方向后以非零退出）。对已在网页生成故事的项目，先停下 Web 服务，再用 CLI 查看状态、采用版本或运行后续工序：

```bash
PROJECT_ID=把项目ID粘贴到这里
npm start -- status "$PROJECT_ID"
cat "projects/$PROJECT_ID/artifacts/story/v1.json"
npm start -- adopt "$PROJECT_ID" story 1
NO_PROXY=127.0.0.1,localhost npm start -- run "$PROJECT_ID" script
```

CLI 的 `adopt` 只记录采用，下一道需显式执行 `run`。可用工序键为 `story`、`script`、`bible`、`board`；对已采用工序再次运行或切换采用版本需加 `--confirm`，存在未汇总暂存时可用 `--resume` 或 `--restart`。

## 评测与人工评分

固定上游结构评测各自新建项目，分别检查四道工序的结构契约：

```bash
# 离线重复检查（合成 token，不更新基线）
EVAL_FAKE=1 npm run eval -- --repeat 3
npm run context:compare

# 真实模型评测（默认单案例超时 10 分钟，可通过 EVAL_TIMEOUT_MS 调整）
MODEL_ID=ollama/qwen3.8:27b NO_PROXY=127.0.0.1,localhost npm run eval
```

当前评测系列为 `reelloom-4stage-v2`，期望基线路径为 `evals/baselines/4stage-v2.json`（仓库保留上一代历史基线 [`evals/baselines/4stage-v1.json`](./evals/baselines/4stage-v1.json) 供查阅；缺少 `v2` 基线且结构全过时输出 `SIGN-OFF: STRUCTURE ONLY`）。真实运行对照见 [四工序 Qwen 与 DeepSeek 真实评测对照](./evals/runs/compare-4stage-qwen-vs-deepseek.md)，签收规则见 [`src/eval/report.ts`](./src/eval/report.ts)。

若要对比“单提示直出（`single`）”与“四工序流水线（`harness` 及消融组）”在连续四工序创作上的表现，可运行配对盲评（详见 [`evals/creative/README.md`](./evals/creative/README.md)）：

```bash
EVAL_FAKE=1 npm run eval:creative
npm run eval:creative:score -- <run_dir>
npm run eval:creative:render -- <run_dir>
```

在网页产物标签头的“更多”菜单中，可按[五档锚点](./evals/rubric.md)记录绑定版本的人工评分并导出汇总；评分不改变采用状态。详见[第 8 章](./chapters/p08.md)。

## 多用户与云端边界

默认 `HARNESS_MODE=local` 是本机无鉴权入口。`hosted` 模式通过 `HARNESS_ACCESS_TOKENS` 或 `HARNESS_ACCESS_TOKENS_FILE` 校验令牌，项目按 `projects/<user>/<id>/` 隔离，默认每用户并发 **1**、UTC 每日启动 **20** 次（可由 `HARNESS_MAX_CONCURRENT`、`HARNESS_DAILY_RUNS` 调整）。部署与安全边界见[附录：搬上云端之前](./chapters/appendix-cloud.md)。

## 实现细节与回看第一篇

### 目录与运行状态说明

```text
book/build/
  src/contracts/             四工序与简报/方向/诊断 schema、分镜拼装与 Markdown 渲染
  src/workflow/              依赖关系、状态与审阅规则
  src/project/               版本、简报、方向、诊断、来源、暂存、评分与有界运行记录
  src/agent/                 提示、工具、简报起草/诊断会话、逐场提交与运行摘要
  src/creative/              连续创作配对盲评运行、重封包与计分
  src/server/                REST、SSE、对话时间线、运行锁与 hosted 隔离
  src/cli.ts                 new / status / run / adopt
  web/src/                   React 工作台前端（项目列表、对话、简报、产物审阅、运行记录）
  examples/sample-project/   《留给风的一格》四工序静态样例
  evals/                     固定上游评测案例、历史基线与连续创作盲评套件
  projects/<id>/             本机运行数据（git 忽略）：project.json、brief/、directions/、
                             diagnoses/、threads/、audit.jsonl、artifacts/、staging/、sessions/
```

- **模型配置与输出上限**：配置来自本包 [`pi-agent/models.json`](./pi-agent/models.json)，不加载本机全局 pi 配置。`contextWindow: 32768`，关闭自动上下文压缩（`compaction: { enabled: false }`）。`qwen3.8:27b` 默认 `maxTokens: 8192`，`deepseek-flash` 默认 `maxTokens: 2048`；[`src/agent/model.ts`](./src/agent/model.ts) 对 Ollama 显式设置 `compat.maxTokensField = "max_tokens"`，确保上限映射到 Ollama 的 `num_predict`。
- **单次运行轮数上限**：

| 任务 / 工序 | 最大轮数 | 超限说明 |
|---|---:|---|
| 故事、设定集、简报起草、版本诊断 | 8 | 超限停在 `max_turns`（界面提示“这次生成已到次数上限”） |
| 剧本 | 20 | 同上 |
| 分镜板 | 24 | 同上 |

- **结束原因（`stop_reason`）**：

| 标识 | 中文含义 / 状态说明 |
|---|---|
| `draft_written` | 已交稿，等你审阅（草稿过检落盘） |
| `directions_proposed` | 等你选方向（提出方向停靠） |
| `brief_suggested` | 简报起草完成 |
| `diagnosis_submitted` | 版本诊断完成 |
| `no_draft` | 只回复文字未交稿 |
| `max_turns` | 这次生成已到次数上限 |
| `model_error` | 模型调用错误 |
| `runtime_error` | 运行时错误 |
| `aborted` | 用户取消 |
| `interrupted` | 服务重启或意外中断 |
- **项目格式版本**：当前 `project.json` 为 `format_version: 2`，旧格式项目会被拒读。`projects/` 含本地运行会话记录，不要提交或直接公开。

### 回看第一篇：第一篇的闸门在织影里变成了什么

| 第一篇章节 | 那章的机制 | 织影里对应的机制 | 第二篇对应章节 |
|---|---|---|---|
| [第 2 章 · 从零写最小 harness](../harness/chapters/ch02.md) | 统一运行循环、受限工具调用与 `stop_reason` 停机裁决 | 受限执行环境、工序专属交稿工具与 `stage_run_end` 统一停机记录 | [第 2 章 · 跑出第一份稿](./chapters/p02.md) |
| [第 3 章 · 自己造工具 + 隔离本机配置](../harness/chapters/ch03.md) | 自定义工具 TypeBox Schema 强校验，隔离全局环境与私人配置 | 四工序产物契约强校验，关闭全局扩展与本包 `pi-agent/models.json` 受控加载 | [第 1 章 · 先看成品](./chapters/p01.md)、[第 2 章 · 跑出第一份稿](./chapters/p02.md) |
| [第 4 章 · 刹车：轮数与超时](../harness/chapters/ch04.md) | 循环轮数硬刹车（`max_turns`）与工具执行超时 | 每道工序轮数硬上限（超限即停 `max_turns`）与评测单案例超时 | [第 2 章 · 跑出第一份稿](./chapters/p02.md)、[第 8 章 · 验好货再交稿](./chapters/p08.md) |
| [第 5 章 · 边界：白名单与路径沙箱](../harness/chapters/ch05.md) | 工具白名单与工作区外路径越界拦截 | 工序专属工具白名单（仅开放专属写入与上游只读），禁止任意系统读写 | [第 2 章 · 跑出第一份稿](./chapters/p02.md)、[附录 · 搬上云端之前](./chapters/appendix-cloud.md) |
| [第 6 章 · 评测基线与签字](../harness/chapters/ch06.md) | 自动化评测基线与零回归自动化签字（sign-off） | 四工序独立自动化评测（`reelloom-4stage-v2`）与结构放行门禁 | [第 8 章 · 验好货再交稿](./chapters/p08.md) |
| [第 7 章 · 上下文预算与重试降级](../harness/chapters/ch07.md) | 上下文预算刹车、输出截断与工具重试降级 | 剧本与分镜板按场拆分提交减小单次输出范围，配合暂存区、程序汇总与参数容错解码 | [第 4 章 · 长剧本拆开写](./chapters/p04.md)、[第 8 章 · 验好货再交稿](./chapters/p08.md) |
| [第 8 章 · 人机确认门 + 第一次写入](../harness/chapters/ch08.md) | 关键写入操作人机确认门（HITL）与可写沙箱隔离 | 工序间人工审阅签字门（采用、丢弃、要求修改），草稿不自动覆盖定稿 | [第 3 章 · 让人签字把关](./chapters/p03.md) |
| [第 9 章 · 成本与延迟预算](../harness/chapters/ch09.md) | Token 消耗与全局耗时预算拦截 | 固定外观程序原样注入、零模型调用重新拼装、局部修改只重交单场；hosted 模式限制并发与日启动次数 | [第 6 章 · 外貌不用每次重写](./chapters/p06.md)、[第 7 章 · 改一处，不用推倒重来](./chapters/p07.md) |
| [第 10 章 · 综合项目：片场场记](../harness/chapters/ch10.md) | 多产物流水线依赖、产物 JSON 结构键值校验与中途异常原子停机（Fail-stop） | 设定集覆盖检查、分镜板镜头引用检查；未汇总场次留存暂存区，非法不污染正式版本 | [第 4 章 · 长剧本拆开写](./chapters/p04.md)、[第 5 章 · 角色道具先对上号](./chapters/p05.md) |
| [第 11 章 · 从失败到修复](../harness/chapters/ch11.md) | Trace 驱动根因修复、拒绝率与完成率分立统计 | 评测中写入/汇总拒绝数与完成率分立看，机器确定性检查与人工评分分层 | [第 8 章 · 验好货再交稿](./chapters/p08.md) |
