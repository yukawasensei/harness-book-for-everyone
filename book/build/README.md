# 第二篇 · 织影 / Part II · Reelloom

第一篇用小实验讲 harness 的闸门。第二篇把这些闸门接进短片文本创作工具「织影」。每个项目都是本地 Markdown 工作区，包含 `brief.md`、`story.md`、`script/`、`bible/`、`board/` 和只读的 `board/compiled/`。通用 Agent 借助内置 Skill 和受限文件工具，在文件契约、路径沙箱、提问与交稿停靠、快照与防覆盖检查的约束下产出分镜板。本包与 [`book/harness/`](../harness/) 独立安装，十章共用当前代码。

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
3. **看改动并采用**：在右侧工作面板浏览、编辑或「对比」文件；在「待审交稿」卡片点「采用」打下快照（若附带下一步建议，对话区会弹出程序生成的提醒，回复确认即可继续），或点「要求修改」继续返工。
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

在 `book/build` 下运行离线检查。

```bash
npm test
npm run typecheck
npm run lint
```

用 `npm run build` 将网页打包至 `web/dist`。默认真实模型为本机的 `ollama/qwen3.8:27b`，地址是 `http://127.0.0.1:11434/v1`。使用 DeepSeek 时，在 `book/build/.env` 或环境变量中配置 `DEEPSEEK_API_KEY`。

```bash
NO_PROXY=127.0.0.1,localhost MODEL_ID=ollama/qwen3.8:27b npm run dev
# 或改用 DeepSeek
MODEL_ID=deepseek/deepseek-flash npm run dev
```

CLI 可以接着操作离线演示项目。在网页选完方向，等到出现首份「待审交稿」，再停止 Web 服务。在 `projects/` 找到该项目的目录名，填入 `PROJECT_ID`。读取 `story.md` 后，在 `status` 的 JSON 输出中确认 `card.type` 为 `delivery`，将 `card.data.id` 填入 `DELIVERY_ID`。`adopt` 在项目 ID 之后只接收这个交稿 ID，`run` 在项目 ID 之后接收一句自然语言请求。

```bash
PROJECT_ID='填入项目目录名'
cat "projects/$PROJECT_ID/story.md"
npm start -- status "$PROJECT_ID"
DELIVERY_ID='填入 card.data.id'
npm start -- adopt "$PROJECT_ID" "$DELIVERY_ID"
HARNESS_DEMO=1 npm start -- run "$PROJECT_ID" '请把主角改名为林舟，并同步相关稿件、重拼分镜后交稿。'
```

## 评测与人工评分

`npm run eval` 对两道题各重复三次。每个项目先生成完整分镜，再在同一会话中改名并重新交稿。评测核对结构、交付、改名同步和每次运行的停机原因。追踪证据不足时，`length` 标为未知，该项目无法通过验收。每次结果写入 `evals/runs/local/` 下的 `summary.json`。

```bash
EVAL_FAKE=1 npm run eval -- --repeat 3
NO_PROXY=127.0.0.1,localhost MODEL_ID=ollama/qwen3.8:27b npm run eval -- --repeat 3
MODEL_ID=deepseek/deepseek-flash npm run eval -- --repeat 3
```

三份 `agent-v1` 基线的初次交付、改名同步和再次交付均为 6/6。[离线脚本](./evals/baselines/agent-v1-offline.json) · [DeepSeek Flash](./evals/baselines/agent-v1-deepseek.json) · [本地 Qwen 27B](./evals/baselines/agent-v1-qwen.json)

内容质量由人工独立评审。运行 `EVAL_FAKE=1 npm run eval:creative` 可生成离线盲评样本，再在本地开发服务的 `/?rate` 评分。操作和评分规则见[第 10 章](./chapters/p10.md)、[五档评分锚点](./evals/rubric.md)。

部署默认使用 `HARNESS_MODE=local`。`hosted` 模式按令牌绑定租户，项目位于 `projects/<user>/<id>/`。单进程默认每用户并发 **1**、每 UTC 日运行 **20** 次。[云端部署附录](./chapters/appendix-cloud.md)

## 实现细节与回看第一篇

```text
book/build/
  src/agent-v2/  pi 会话、Markdown 工作区、文件工具与校验
  src/contracts/ 结构与跨文件校验、分镜拼装所用的契约
  src/project/   项目路径与运行记录读取
  src/server/    REST、SSE、运行循环与托管鉴权
  src/cli.ts     new / status / run / answer / adopt
  skills/        内置创作与诊断 Skill
  scripts/       评测与本地启动入口
  src/creative/  配对盲评样本与计分
  web/src/       React 工作台
  evals/         评测案例、基线与盲评资料
```

会话启用 pi SDK 上下文压缩，使用 `thinkingLevel: "off"`。DeepSeek Flash 的上下文窗口和输出上限为 `131072 / 8192` token，本地 Qwen 为 `32768 / 8192` token。[仓库模型配置](./pi-agent/models.json) · [会话设置](./src/agent-v2/session.ts)

每次对话运行最多 48 轮模型响应，第 48 轮后仍需继续工具循环时以 `max_turns` 停止。[运行循环](./src/server/runs.ts)

| `stop_reason` 分类 | 标识与含义 |
|---|---|
| 提问与交稿 | `waiting_for_user`（等用户回答）、`awaiting_review`（已交稿待审） |
| 普通结束 | `stop`（本轮回复结束） |
| 达到上限或中断 | `max_turns`（轮数上限）、`length`（输出长度上限）、`error`（运行错误）、`aborted`（取消）、`interrupted`（运行中断） |

旧版见标签 `reelloom-pipeline-v1`。

### 回看第一篇

| 第二篇章节 | 织影里的机制 | 第一篇可回看 |
|---|---|---|
| [第 1 章 · 工作区与文件契约](./chapters/p01.md) | 人和 Agent 共编有契约的 Markdown 文件，交付时独立验收 | [第 10 章 · 综合项目](../harness/chapters/ch10.md)、[第 11 章 · 从失败到修复](../harness/chapters/ch11.md) |
| [第 2 章 · 通用工具、路径沙箱与轮数刹车](./chapters/p02.md) | 持久 pi 会话只启用工作区工具，并受路径检查与 48 轮上限约束 | [第 2 章 · 最小 harness](../harness/chapters/ch02.md)、[第 3 章 · 工具与配置隔离](../harness/chapters/ch03.md)、[第 4 章 · 轮数与超时](../harness/chapters/ch04.md)、[第 5 章 · 路径沙箱](../harness/chapters/ch05.md) |
| [第 3 章 · 让 Agent 自己决定下一步](./chapters/p03.md) | Skill 指导行动，提问和交稿工具结束当次运行 | [第 2 章 · 运行循环](../harness/chapters/ch02.md)、[第 8 章 · 人机确认门](../harness/chapters/ch08.md) |
| [第 4 章 · 改动可见、采用即快照与人工编辑防覆盖](./chapters/p04.md) | 改动可对比，采用留快照，人工保存校验读取时的文件哈希 | [第 8 章 · 写入与人工确认](../harness/chapters/ch08.md) |
| [第 5 章 · 上下文管理与额度配置](./chapters/p05.md) | 分段读文件、压缩会话，配置窗口并观测消耗 | [第 7 章 · 上下文预算](../harness/chapters/ch07.md)、[第 9 章 · 成本与延迟](../harness/chapters/ch09.md) |
| [第 6 章 · 按场分文件与写后校验自修](./chapters/p06.md) | 每场剧本独立成文件，写入后返回校验结果供 Agent 修正 | [第 10 章 · 产物结构校验](../harness/chapters/ch10.md)、[第 11 章 · 从失败到修复](../harness/chapters/ch11.md) |
| [第 7 章 · 跨文件引用与设定一致性](./chapters/p07.md) | 校验设定覆盖及镜头实体引用，返工后检查旧名残留 | [第 10 章 · 多产物依赖](../harness/chapters/ch10.md) |
| [第 8 章 · 固定外观由程序拼装](./chapters/p08.md) | 程序将已校验的设定编入分镜板，并保护编译目录 | [第 5 章 · 路径沙箱](../harness/chapters/ch05.md)、[第 10 章 · 产物校验](../harness/chapters/ch10.md) |
| [第 9 章 · 来源追踪、过期提示与零模型重拼](./chapters/p09.md) | 通过来源哈希发现过期，可在不发起模型运行的情况下重拼 | [第 9 章 · 成本与延迟](../harness/chapters/ch09.md)、[第 10 章 · 多产物依赖](../harness/chapters/ch10.md) |
| [第 10 章 · 评测验收与架构取舍](./chapters/p10.md) | 回归评测覆盖生成与改名返工，内容质量独立盲评 | [第 6 章 · 评测基线](../harness/chapters/ch06.md)、[第 11 章 · 失败证据](../harness/chapters/ch11.md) |
| [附录 · 搬上云端之前](./chapters/appendix-cloud.md) | 鉴权绑定租户目录，以单用户并发限制和 UTC 日配额控制运行 | [第 5 章 · 路径沙箱](../harness/chapters/ch05.md)、[第 9 章 · 成本预算](../harness/chapters/ch09.md) |
