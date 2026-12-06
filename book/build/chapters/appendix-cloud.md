# 附录 · 搬上云端之前

> 上一章：[第 10 章 · 评测验收与架构取舍：流水线 vs 通用 Agent](./p10.md) · [本篇入口](../README.md)

## 问题

你在自己的电脑上把织影用顺了，打算搬到云服务器上让团队里的编剧和导演一起用。讨论部署方案时，团队很快分成两派：

- 一派听说开放了文件工具的 Agent 很危险，坚持给每个用户单独起一套重型虚拟机或容器集群，运维和成本居高不下。
- 另一派直接把本地服务端口暴露到公网，结果甲编剧在左栏看到了乙编剧的工作区，半夜又有人连续发起生成，刷空了一整天的模型额度。

**没有先核对当前系统手里的真实工具权限，要么防卫过当去造重型容器，要么漏掉身份鉴权、租户目录隔离、路径沙箱与每日配额。**

## 先核对工具权限：判断是否需要容器沙盒

决定防护级别前，先逐项核对三个问题：

1. 模型能不能让服务器执行任意代码、终端命令或外部脚本？
2. 模型能不能指定任意网址联网，或突破工作区读写任意系统路径？
3. 多人同时访问时，谁能看谁的项目？单人每天能启动多少次运行？

前两个问题用于判断执行与访问边界，第三个问题对应身份鉴权、租户隔离与配额。当前织影挂载 10 个 Agent 工具，网页操作另由服务端接口处理。

| 工具与操作类型 | 执行任意代码 | 访问任意网络 | 读写任意路径 | 需要守住的边界 |
|---|---|---|---|---|
| 沙箱内通用文件工具（`list_dir`、`read_file`、`write_file`、`edit_file`、`delete_file`、`search_files`） | 否 | 否 | 否（工作区相对路径，以及 `read_file` 的受控技能文件入口） | 工作区沙箱拒绝 `..`、绝对路径、符号链接、硬链接和符合隐私规则的路径。`.reelloom/` 对通用工具不可见，`board/compiled/` 和 `skills/` 禁止通用工具写入 |
| 校验与拼装工具（`check`、`assemble_board`） | 否 | 否 | 否 | 校验读取当前项目并记录校验事件。拼装通过专用路径写入 `board/compiled/storyboard.md`，同时保存版本内容与审计记录 |
| 显式停靠工具（`ask_user`、`deliver`） | 否 | 否 | 否 | 为当前项目生成提问卡或交稿卡。`deliver` 会读取所列交稿文件并保存对应版本 |
| 网页编辑、采用快照、导出分镜板与零模型重新拼装 | 否 | 否 | 否 | 仅操作本人租户目录内项目；上述操作均不调用模型、不扣配额 |

第 2 章的 `noTools: "all"` 关闭 pi 内置工具，产品会核对实际激活的工具清单。当前工具权限限于表中操作，云端模型请求由服务端按模型配置发起。是否按用户部署容器，要结合宿主部署与隔离要求判断。未来若增加终端执行、外部网页抓取或本地音视频转码，应按新增工具权限重新评估进程、文件与网络隔离。

```mermaid
flowchart LR
  U["访问者请求 / Visitor Request"] --> T["核验 Bearer 令牌 / authenticate"]
  T --> D["锁定租户目录 / projects/&lt;user&gt;/"]
  D -->|"发起对话运行 / POST /messages 等"| Q["检查并发与 UTC 日配额 / TenantQuota"]
  Q -->|"额度可用 / Quota Available"| R["预占配额并启动会话 / Reserve & Run"]
  D -->|"编辑 / 采用 / 重拼 / 导出 / Zero-LLM Actions"| F["零模型操作免运行配额 / Allowed Without Run Quota"]
```

## 三道轻量防线：令牌鉴权、租户隔离与每日配额

开启 `HARNESS_MODE=hosted` 前，先完成三项部署配置。

1. **在反向代理终止 HTTPS**。公开入口使用 HTTPS，由反向代理将 `/api` 请求转发给内部 HTTP 服务。API 默认监听 `127.0.0.1`，部署时把 API 端口留在内部。
2. **只公开 `web/dist`**。网页打包后的静态目录为 `web/dist`，将它设为静态站点根目录。把项目存储 `projects/` 和服务端配置留在公开目录之外。
3. **配置站点源 `HARNESS_ORIGIN`**。将它设为浏览器访问的公开站点源，例如 `https://reelloom.example.com`，保留协议、主机和所需端口，省去路径和末尾斜杠。托管 API 会拒绝带有与此值不完全一致的 `Origin` 请求头的请求。

通过 `HARNESS_ACCESS_TOKENS` 或 `HARNESS_ACCESS_TOKENS_FILE` 配置成员令牌后，服务端启用以下三道防线。

1. **访问令牌鉴权（`authenticate`）**。给每位成员分配由 24–512 个可打印、非空白 ASCII 字符组成的唯一令牌。服务端对等长的值用 `timingSafeEqual` 比对 `Authorization: Bearer <token>`。未认证时，从左栏底部「偏好设置」打开「访问令牌」输入框与「连接用户」按钮（`TokenGate.tsx`）。连接成功后加载项目列表。鉴权成功后访问 `/api/creative-runs`，`hosted` 模式仍返回 `403`。
2. **租户目录隔离与路径脱敏（`tenantRoot` + `publicData`）**：项目存放在 `projects/<user>/<project-id>/` 下。服务端只在当前令牌对应的租户内查找项目，其他租户的项目 ID 会返回 `404 项目不存在`。`Workspace.access` 约束工作区路径。事件记录和部分错误文本使用 `publicData` 隐去令牌与本机绝对路径，导出响应和服务端诊断日志各有独立的敏感信息过滤。
3. **单用户并发锁与 UTC 每日配额（`TenantQuota`）**：单服务进程默认每用户并发 **1**（`HARNESS_MAX_CONCURRENT`）、每 UTC 日预占至多 **20** 次运行（`HARNESS_DAILY_RUNS`）。每日次数持久化在租户目录 `quota.json`，预占后启动失败或中断也计一次。超限返回 `429`（提示“已达到每用户并发运行上限，请等待运行结束”或“已达到今日运行次数上限，请在 UTC 次日重试”）并记入 `quota-audit.jsonl`。人工编辑保存、采用快照、单文件恢复、零模型「重新拼装」与「导出」不经过配额门禁。

![云端多用户模式未认证界面（访问令牌弹窗包含输入框与“连接用户”按钮）](./images/app-01-token-gate-v2.png)

![每日配额达到上限时的工作台（确认选择被拒绝并提示“已达到今日运行次数上限，请在 UTC 次日重试”）](./images/app-02-quota-limit-v2.png)

## 迁移旧版四工序 JSON 项目

如果服务器上还留有旧版（`format_version: 2`，`reelloom-pipeline-v1`）的四工序 JSON 项目，不需要手工改目录。织影提供一次性迁移脚本（`src/agent-v2/migrate.ts`）：

```bash
cd book/build
npm run migrate:legacy -- <project-id> [tenant-id]
```

1. 读取旧 `project.json`，从 `brief/` 和 `artifacts/{story,script,bible,board}/` 各取最新有效版本。将可用稿件写为 `brief.md`、`story.md` 和 `script/`、`bible/`、`board/` 下的 Markdown 文件。
2. 将 `project.json`、`artifacts/`、`sessions/`、`staging/` 等已知旧版路径逐项原子移动到 `.reelloom/legacy/`。
3. 调用零模型的 `project.assemble()`。校验通过时生成编译分镜。脚本写入 `.reelloom/project.json`，并通过 `skipped` 和 `validation` 返回跳过的旧版本与校验结果。
4. 迁移清单存于 `.reelloom/migration.json`。文件未被另外修改且归档路径无冲突时，可以重跑续迁。已有工作区项目元数据时，脚本返回 `already_migrated: true`。

## 照着做：交给你的 AI 编程工具

- **要做什么**
  1. 在 `hosted` 模式下为全部 API 与 SSE 路由接入 Bearer 令牌鉴权与 `Origin` 检查，按已认证用户 ID 隔离 `projects/<user>/` 目录，并在对外响应与诊断日志中分别核对脱敏范围。
  2. 为每个租户实现并发锁与落盘的 UTC 每日运行配额（`TenantQuota`），仅在启动对话运行（`/messages`、`/questions/:id/answer`、`/deliveries/:id/request-changes`）时预占次数。一次运行可包含多轮模型响应，离线演示运行也走同一配额入口。文件读写、快照、零模型重拼和导出免运行配额。
  3. 提供幂等的旧版 JSON 项目迁移脚本，将识别到的旧版路径归档至 `.reelloom/legacy/`。
- **必须守住**
  1. **租户目录与路径沙箱双重把关**：用户根目录由服务端按令牌绑定，工作区内所有通用文件工具仍受 `Workspace.access` 约束，禁止符号链接、硬链接和越界路径。
  2. **启动运行前同步预占每日额度，重启后沿用当日计数**。单进程内同步预占并通过原子替换写入 `quota.json`，并发运行数在进程内维护。
  3. **零模型操作免运行配额**。配额用尽时用户仍可编辑、采用、从快照恢复单个可写文件、零模型重拼和导出分镜板。
- **怎么验收**
  1. 运行 `npm run test:one -- src/hosted.test.ts '.*'`，确认无令牌返回 `401`、跨租户读取和 SSE 返回 `404`、用尽日配额后发起运行返回 `429`，另一租户的运行计数仍为 0。
  2. 对已有完整稿件的项目，设日配额为 1 并用尽它。以该项目拥有者的令牌调用 `PUT /file`、`POST /board/assemble` 与 `GET /board/export`，确认合法保存、成功拼装和导出均能完成。
  3. 对一个稿件完整的旧版 `format_version: 2` 测试项目执行 `npm run migrate:legacy -- <project-id>`，检查 `validation`、新 Markdown 文件和 `.reelloom/legacy/` 归档。第二次执行应返回 `already_migrated: true`。租户项目在命令末尾加租户 ID。

## 实现索引

- [`src/server/hosting.ts`](../src/server/hosting.ts)、[`TokenGate.tsx`](../web/src/features/auth/components/TokenGate.tsx) → `hostingFromEnv`、`validateHosting`、`authenticate`、`publicData`、`TenantQuota` 提供托管配置、令牌鉴权、路径脱敏、单用户并发锁与 UTC 每日配额，`TokenGate` 提供令牌输入。
- [`src/project/paths.ts`](../src/project/paths.ts)、[`src/agent-v2/workspace.ts`](../src/agent-v2/workspace.ts) → `tenantRoot`、`containedPath` 与 `Workspace.access` 实现租户目录隔离和工作区路径沙箱。
- [`src/server/index.ts`](../src/server/index.ts)、[`src/hosted.test.ts`](../src/hosted.test.ts) → `createLocalServer` 挂载租户作用域与配额门禁，并提供多租户离线测试。
- [`src/agent-v2/migrate.ts`](../src/agent-v2/migrate.ts)、[`scripts/migrate-legacy.ts`](../scripts/migrate-legacy.ts) → `migrateLegacy` 实现旧四工序 JSON 项目到 Markdown 工作区的一次性可续迁转换与 `.reelloom/legacy/` 归档。
