# 织影 Reelloom · 设计系统

## Token（`styles/globals.css`）

| Token | 用途 |
|---|---|
| background / foreground | 页面底与正文 |
| card / card-foreground / muted / muted-foreground | 卡片与次要文案 |
| popover / popover-foreground | 浮层 |
| border / input / ring | 边框、表单、焦点环 |
| primary / primary-foreground | 主操作（石墨深灰，深底白字） |
| secondary / accent（及 *-foreground） | 次要面与高亮（中性灰） |
| sidebar / sidebar-foreground | 侧栏底与文案 |
| destructive / success / warning / info | 状态语义 |
| model / injected（及 *-foreground） | 提示词：模型部分（蓝）/ 程序注入（绿） |
| radius-sm/md/lg/xl | 圆角刻度 |
| font-sans / font-mono | 正文字体 / 等宽 |

Light + dark 跟随 `prefers-color-scheme`（另有 `.dark` 变体钩子）。组件内只用 Tailwind token 类，不写十六进制、不写 inline style、不写散落自定义 CSS 类。滚动条（原生 + ScrollArea）用 `border` / `muted-foreground` token，并设 `color-scheme`，避免暗色下亮白轨道。站点图标为 `public/favicon.svg`（Clapperboard 简化）。

产物预览保留可读结构类名（样式仍走 token）：`.prompt-card`、`.prompt-card.scene-revised`、`.prompt-model`、`.prompt-injected`。

## 字体

`system-ui` + `"Noto Sans SC"` / PingFang / Microsoft YaHei 回退；等宽用于 ID / JSON。

## 原语（`components/ui`）

button、card、badge、dialog、alert-dialog、alert、dropdown-menu、tabs（含 ClosableTabsTrigger）、tooltip、popover、textarea、input、scroll-area、sheet、collapsible、separator、skeleton、sonner、switch、resizable。

- 交互容器优先用这些原语；变体用 `cva`。
- 一文件一组件，单文件必须 ≤200 行（ESLint `max-lines`）。
- 图标只用 `lucide-react`，禁止 emoji 当图标。
- **alert**：内联提示横幅；变体 `info` / `warning` / `destructive` / `success`，只用语义 token；替换业务里手写 `bg-warning/15` 类横幅。
- **ClosableTabsTrigger**（`tabs.tsx`）：基于 Radix Tabs 的可关闭标签触发器；关闭钮用 `Button` ghost/icon（`asChild` 避免嵌套 button）；保留方向键切换与 ARIA；工作台标签栏使用。
- **resizable**：封装 `react-resizable-panels` 的 `Group` / `Panel` / 带 border token 与悬停态的拖拽手柄（`ResizableHandle`）；AppShell 三栏与工作台内容区 / 文件树分栏共用。

## 通用组件（`components/common`）

- **StatusIndicator**：小圆点 + 可选中文文案。输入为状态枚举（工序 `StageStatus | "running"`，审阅 `ReviewStatus`），内部映射到 `success` / `warning` / `primary` / `muted` / `destructive` 与中文标签；按枚举取色，不按中文文案匹配。`showLabel` 可为 `true` / `false` / `"auto"`（祖先 `@container` ≥12rem 才显示文案，文件树窄栏只用圆点）。文件树、OverviewTab、ReviewCard、标签内容头共用。
- **TreeRow**：文件树与项目—会话树共用的行外观（缩进、选中、焦点、`min-w-0`）；支持 `asChild`，交互语义由调用方保留；行内标题 truncate，状态与操作钮 `shrink-0`。
- **CopyTextButton**：复制纯文本到剪贴板，成功后短暂显示「已复制」；源文件视图与提示词复制共用。
- BrandMark、TechnicalDetails。

## 文案语气

大白话中文；不露英文字段名；错误与校验经 `lib/format` 中文化；语气克制，不夸张、不喊口号、不用感叹号。

## 业务组件

路径：`features/chat` 时间线卡片；`features/artifacts` 右栏产物；`features/sessions` 会话列表。跨 feature 只经对方 `index.ts`。

1. **EmptyState（空状态）**：居中引导；标题「你想拍一部什么样的短片？」；内嵌 Composer；三张示例（深空孤舰、老钟表店、雨夜古渡）；底注六阶段交稿说明。
2. **PlanCard（计划卡，已废弃删除）**：v2 全面重构为四道工序（故事 → 剧本 → 设定集 → 分镜板），工序进度与状态统一收敛至工作台标签栏 + 总览标签与对话流交稿卡，废弃旧版六工序纵向计划卡。
3. **ReviewCard（交稿卡）**：学 Codex「已编辑 N 个文件」——标题「{工序} vN · 已交稿」+ `StatusIndicator`；剧本/分镜板列出重交/沿用/删除场号（`version_metadata.revision` / `SceneChanges`），故事/设定集显示「基于 vN 修改」或「首版」；超过 3 行用 `SceneChangeSummary`（`collapsible`）折叠。按钮「查看变更」（有 `revise_from` 时，打开对比视图）、「查看并审阅」（预览）。`openArtifactTab({ view })` 传初始视图。签字只在右栏 ReviewPanel。
4. **SceneChangeSummary**：改动摘要行列表（重交/沿用/删除等）；超 3 行折叠「再显示 N 项」；交稿卡与场次变更展示共用。
5. **ToolCallCard（工具调用卡）**：工具中文名；running / success / error；折叠参数与结果。
6. **SystemNotice（系统提示卡）**：error / quota / stale / info 四型；可选操作按钮。
7. **RunStatusBar（运行状态条）**：「正在写{阶段}…」+ 可选「中断」。
8. **工作台标签栏 + 总览标签**：右栏多标签；固定「总览」展示四工序状态、当前版本与下一步；每道工序一个可关标签（再次打开则聚焦并更新版本/锚点）。`OpenArtifactTabInput.view` 可选初始视图（预览/源文件/对比），不持久化。
9. **ArtifactTabHeader（标签内容头）**：面包屑（工序 / 版本 / 锚点）+ `StatusIndicator` + 视图切换「预览 | 源文件 | 对比」（`tabs`）+ 紧凑 `VersionPicker` + 审阅入口（采用 / 要求修改；窄宽收进 `MoreActionsMenu`）+ 更多菜单。读取 `initialView` + `viewEpoch` 应用外部打开请求的初始视图。源文件为只读格式化 JSON（`SourceView` + `CopyTextButton`）；对比为所选版本 vs 来源/上一版的按行 JSON diff（`lib/json-diff` + `diff` 包，`CompareView` 可「只看变化」）。
10. **ArtifactPreview（产物预览）与 BoardPreview（分镜板）**：按阶段结构化渲染；强制换行防横向滚动。分镜板按场分组，展示场次小标题（场号、地点、时间）、镜号、景别、运镜、动作与画面、对白与声音、时长、设定引用名称与等宽 ID；画面提示词分蓝色镜头描写（model）与绿色设定注入（injected），配图例与单镜复制；顶部支持 Markdown 导出；待更新状态下提供黄色横幅与零模型重新拼装。
11. **RunSummaryCard（运行摘要）**：当前/最近运行文案、开始时间、耗时与用量、错误明细。
12. **ArtifactTree（产物文件树）**：工作台内容区右侧可拖拽收起的文件树（`resizable`）；按工序/版本/场次·设定·镜头展开；筛选用 `input`、滚动用 `scroll-area`、折叠用 `collapsible`；状态用 `StatusIndicator`；单击打开对应工序标签并定位锚点。

相关配套：SessionList、Composer、VersionPicker、MoreActionsMenu、ReviewPanel / ReviewActions、RatingDialog / RatingPanel。

## 预览

开发态打开 `?design` 或 `#/design` 审阅基础原语与业务卡片状态（见 `app/DesignPreview`）。

## 项目与会话

- **SessionList → ProjectThreadGroup → ThreadRow**：项目搜索、可折叠项目组、会话选择与行内改名。输入、按钮、滚动和折叠使用 ui 原语；项目状态点复用 StatusIndicator。
- 项目标题命中时保留全部会话；会话标题命中时保留所属项目。会话时间显示相对时间，悬停显示 `formatLocalDateTime` 格式化的完整时间。
- `useThreads` 负责索引查询、新建与改名；`useStudioSession` 负责项目和会话选择。每项目最近会话存于 `storyboard-studio.selected-thread.<projectId>`，读写均 try/catch；旧项目默认 `main`「主线」。
- 时间线缓存按项目和会话隔离；SSE 对话流按会话过滤，项目快照全部处理。切换会话只重建中栏，工作台继续共享项目产物与运行锁。
- API 层 `thread-context` 在运行、发消息和审阅请求发出时补当前会话；显式 `thread_id` 优先。工作台保持项目级实例，也能将操作写入当前会话。
- `?design` / `#/design` 的 SessionTreePreview 提供内存示例，可筛选、新建、切换和改名，不连接真实项目。

## 运行记录

- **运行记录目录**：ArtifactTree 的第五个顶层目录，默认折叠；展开才读取清单，目录可见时每 5 秒刷新。行显示「工序 · 相对时间」与结束原因；错误点独立于最终结果，修正错误后交稿仍能看到错误标记。清单截断使用 Alert。
- **运行记录标签**：`kind: "run-record"`、`recordId`，ID 为 `run-record:<recordId>`；每份记录单独打开或聚焦，沿用可关闭标签。原有 artifact 标签与 `openStages` 保持兼容；持久化新增可选 `openRuns` / `tabOrder`，保留标签顺序，旧数据无需迁移。
- **RunRecordView / RunEvent**（`features/runs`）：只读摘要与按文件顺序排列、按类型标注的事件卡；保留原始行号。系统提示词、工具参数与每条原始 JSON 用 Collapsible 折叠；JSON 复用 SourceView / CopyTextButton；列表用 ScrollArea；解析错误、工具拒绝和各级截断提示用 Alert。没有修改或重跑入口。
- **RunStatus**：结束原因取 `features/runs/lib/stop-reason` 的枚举映射，Badge 使用语义色；记录错误用与 StatusIndicator 一致的 destructive 小点。`draft_written` → 已交稿（success）；`no_draft` → 未生成草稿（warning）；`aborted` → 已中断（muted）；`interrupted` → 服务重启，已中断（warning）；`max_turns` → 已达轮数上限（warning）；`model_error` → 模型请求失败（destructive）；`runtime_error` → 运行异常（destructive）。未知原因和缺少结束事件分别显示「未知结束原因」「尚无结束记录」。
- `eventModels` / `recordModel` 是纯函数，处理各类事件、坏行、字段截断、摘要与用量；没有记录的字段显示未知，绝不补成 0。结束事件的用量优先于消息用量，避免重复累计。
- **RunRecordsPreview**：`?design` 中的内存示例，展示目录展开、标签开关、默认折叠、工具拒绝、解析错误与截断提示，不访问项目 API。
