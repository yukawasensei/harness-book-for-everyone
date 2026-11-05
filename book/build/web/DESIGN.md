# 织影 Reelloom · 设计系统

## 排版刻度（`styles/globals.css` @theme）

所有字号一律使用下表刻度，严禁在业务组件中散落 `text-[11px]`、`text-[10px]` 等任意值。

| Utility | 字号 / 行高 | 用途 |
|---|---|---|
| `text-2xs` | 10px / 14px | 微型徽标、状态点标签、微型元数据标签、提示词角标 |
| `text-xs` | 12px / 16px | 次要辅助文案、相对时间戳、代码与 JSON 预览、字段注释、警告描述 |
| `text-ui` | 13px / 18px | 导航、工作台标签、文件树行、会话树行、紧凑按钮 |
| `text-sm` | 14px / 20px | 正文基准、对话消息正文、输入框正文、卡片内容 |
| `text-base` | 16px / 24px | 区块小标题、总览卡片标题、对话区顶栏标题 |
| `text-lg` | 18px / 26px | 弹窗标题、空状态引导标题、面板主标题 |
| `text-xl` | 20px / 28px | 首页大标题、关键欢迎页标题 |
| `font-mono text-xs` | 等宽 | 角色/道具/场景 ID（如 `C01`, `S01-01`）、JSON 键值 |

## 视觉原则与区域规则

1. **中性石墨工具感**：整体视觉语言参考 Codex / Claude 桌面端，近白工作区、浅灰侧栏、白底卡片、细边框（border token），摒弃鲜艳装饰色与多余阴影。主操作采用石墨深灰深底白字，焦点环采用低饱和蓝灰。
2. **中栏对话流**：
   - 视觉层级：交稿卡最重（卡片+边框+主要操作按钮），助手消息次之（正文可读），工具步骤最轻（步骤组折叠时单行文案，展开后无框分步骤，弱化干扰）。
   - 宽度：中栏内容居中展开，最大宽度扩展至 768px（`max-w-3xl`），消除原先两侧过宽的空白。
   - 输入框（Composer）：Codex 风格统一圆角卡片，外层包裹 `rounded-xl border border-border bg-card`，内嵌无边框文本框与底部工具行（左侧回车提示，右侧中断/发送按钮）。
   - 工具步骤组（ToolStepGroup）：相邻工具调用自动合并为一个步骤组，折叠时一行展示状态与摘要（如「已完成 4 步 · 读取上游产物、提交单场剧本 ×3、汇总草稿」；运行态显示进行中与当前步骤；含被拒绝且自我修正的步骤时标亮 warning 并显示「其中 1 步被拒绝，已自动修正」）。展开后每步为无边框细行（状态图标 + 中文名 + 简短参数摘要），点击可二级展开查看参数与 TechnicalDetails 及执行结果。
   - 工具调用卡（ToolCallCard）：极简轻量折叠行，状态以微型 Badge 呈现，保留用于独立展示与设计预览。
   - 交稿卡（ReviewCard）：对话流中的核心重点卡片，`w-full max-w-2xl rounded-xl border`，细边框分割线清晰区分场次摘要与审阅操作。
3. **右栏工作台（Workbench）**：
   - 标签栏、内容头、文件树三者采用统一度量衡：细边框分隔（`border-border/70`），对齐高度（TabBar `h-9`、文件树顶部筛选栏 `h-9`、内容头视图栏 `h-7.5`），避免高低错落。
   - 文件树：行高严格保持在 28–32px（`min-h-[1.875rem]`），字号 `text-ui`（13px），选中态浅灰填充（`bg-accent`），状态圆点尺寸小巧（`size-1.5`）不抢眼。
   - 工序总览卡片（OverviewTab）：紧凑网格布局，紧缩内边距与间距，信息密度更贴合桌面 IDE 工具。
4. **产物预览可读性**：
   - 故事（Story）：文档化排版，结构清晰，展示片名、一句话冲突、起承转合四幕脉络与关键基调。
   - 剧本（Script）：按场次卡片展开，场次小标题清晰；动作行与角色对白分层明确（动作带浅灰小标签，对白加粗角色名并提供微缩进）。
   - 设定集（Bible）：档案卡片式排版，名称与等宽编号分立，固定描述与叙事定位分块排布。
   - 分镜板（Board）：保留蓝绿双色提示词含义，全面改为低饱和浅底色块（`bg-model/[0.04]` 与 `bg-injected/[0.04]`），细线边框包裹，搭配微型图例。
5. **左侧会话树（Sidebar）**：
   - 项目行加粗（`font-semibold text-ui`），会话行缩进并弱化相对时间（`text-muted-foreground/60 text-2xs`）。
   - 新建项目按钮改用轻量描边样式（`variant="outline"`），搜索框改用紧凑浅底风格（`h-7 bg-muted/40`），不再喧宾夺主。
6. **暗色模式（Dark Mode）**：
   - 保持清晰的灰度表面梯级：Sidebar（最深 16% L） < Background（18% L） < Card（22% L） < Muted/Accent（26-30% L）。细边框保持高辨识度与极低反差，暗色滚动条轨道保持透明无白边。
7. **空状态（EmptyState）**：
   - 居中放置轻量场记板图标与克制的 20–24px 标题，三张示例卡片采用卡片微投影和细描边，突出探索引导而非花哨 AI 装饰。

## Token（`styles/globals.css`）

| Token | 用途 |
|---|---|
| background / foreground | 页面底与正文 |
| card / card-foreground / muted / muted-foreground | 卡片与次要文案 |
| popover / popover-foreground | 浮层（暗色下 26% L，比卡片/弹窗高一档亮度） |
| border / input / ring | 边框、表单、焦点环 |
| primary / primary-foreground | 主操作（石墨深灰，深底白字） |
| secondary / accent（及 *-foreground） | 次要面与高亮（中性灰） |
| sidebar / sidebar-foreground | 侧栏底与文案 |
| destructive / success / warning / info | 状态语义 |
| model / injected（及 *-foreground） | 提示词：模型部分（蓝）/ 程序注入（绿） |
| radius-sm/md/lg/xl | 圆角刻度 |
| font-sans / font-mono | 正文字体 / 等宽 |

### 动效刻度（Motion Tokens · 借鉴 Fluid Functionalism）

所有过渡与动画时长收敛为统一刻度，严禁在业务组件中手写 `duration-150`、`duration-300` 等任意值。

| Token | 时长 / 曲线 | 用途 |
|---|---|---|
| `duration-fast` / `duration-fast-exit` | 80ms / 60ms | 按钮悬停与按下、小反馈、菜单项、标签切换 |
| `duration-moderate` / `duration-moderate-exit` | 160ms / 120ms | 下拉菜单展开收起、滚动条滑块变宽与显隐、折叠展开 |
| `duration-slow` / `duration-slow-exit` | 240ms / 160ms | 模态弹窗（Dialog / AlertDialog / Sheet）进入与退出 |
| `ease-out-fluid` | `cubic-bezier(0.23, 1, 0.32, 1)` | 进场、展开、减速到位的平滑缓动 |
| `ease-fluid` | `cubic-bezier(0.4, 0, 0.2, 1)` | 通用标准过渡缓动 |

`prefers-reduced-motion: reduce` 下强制去掉位移（translate）与缩放（scale），仅保留颜色、透明度与阴影反馈。

### 浮层层级刻度（Z-Index Tokens）

浮层与定位层一律使用下表语义刻度，不再散落手写 `z-50`：

| Token | 值 | 对应原语与用途 |
|---|---|---|
| `z-sticky` | 30 | 吸顶工具栏、分栏固定头、分栏拖拽手柄命中层 |
| `z-overlay` | 40 | 弹窗背景遮罩（使用 `--overlay` / `bg-overlay` token：浅色 40% 黑，暗色 80% 黑） |
| `z-modal` | 50 | 模态弹窗（Dialog、AlertDialog、Sheet） |
| `z-popover` | 60 | 弹出层与菜单（Popover、DropdownMenu） |
| `z-tooltip` | 70 | 悬停提示（Tooltip） |

浮层表面：暗色模式下弹出层比所在卡片/弹窗亮一档（Card 22% L < Popover 26% L），浅色模式使用细边框（`border-border`）搭配小阴影（`shadow-popover`、`shadow-modal`）。

### 阴影与按下刻度（Shadow Tokens）

| Token | 值 | 用途 |
|---|---|---|
| `shadow-popover` | `0 1px 2px oklch(0 0 0 / 0.05), 0 4px 12px oklch(0 0 0 / 0.08)` | 菜单、Popover、Tooltip 微投影 |
| `shadow-modal` | `0 1px 3px oklch(0 0 0 / 0.08), 0 8px 24px oklch(0 0 0 / 0.12)` | 模态弹窗（Dialog / AlertDialog / Sheet）中深度投影 |
| `shadow-press` | `inset 0 1px 2px oklch(0 0 0 / 0.08)` | 浅底/描边按钮按下内收阴影（outline / subtle / secondary / ghost） |
| `shadow-press-strong` | `inset 0 1px 2px oklch(0 0 0 / 0.22)` | 深色/实色按钮按下内收阴影（default / destructive） |


Light + dark 跟随 `prefers-color-scheme`（另有 `.dark` 变体钩子）。组件内只用 Tailwind token 类，不写十六进制、不写 inline style、不写散落自定义 CSS 类。滚动条（原生 + ScrollArea）用 `border` / `muted-foreground` token，并设 `color-scheme`，避免暗色下亮白轨道。站点图标为 `public/favicon.svg`（Clapperboard 简化）。

产物预览保留可读结构类名（样式仍走 token）：`.prompt-card`、`.prompt-card.scene-revised`、`.prompt-model`、`.prompt-injected`。

## 字体

`system-ui` + `"Noto Sans SC"` / PingFang / Microsoft YaHei 回退；等宽用于 ID / JSON。

## 原语（`components/ui`）

button、card、badge、dialog、alert-dialog、alert、dropdown-menu、tabs（含 ClosableTabsTrigger）、tooltip、popover、textarea、input、scroll-area、sheet、collapsible、separator、skeleton、sonner、switch、resizable。

- 交互容器优先用这些原语；变体用 `cva`。
- 一文件一组件，单文件必须 ≤200 行（ESLint `max-lines`）。
- 图标只用 `lucide-react`，禁止 emoji 当图标。
- **button**：变体含 `default` / `secondary` / `outline` / `subtle` / `destructive` / `ghost` / `link`。hover、active、disabled、loading 各态明确；按下采用 token 化内收阴影（`active:shadow-press` / `active:shadow-press-strong`）与背景加深，**不对整按钮 scale**，布局框与文字位置保持稳定；支持 `loading` 属性，通过隐藏原始文字占位与居中 Spinner 实现加载态宽度不变；侧栏「新建项目」等用 `variant="subtle" size="sm"`。
- **dialog** / **alert-dialog** / **sheet**：层级使用 `z-modal`（50）与 `z-overlay`（40，遮罩统一使用 `bg-overlay` token：浅色 40% 黑，暗色 80% 黑）；进入 slow（240ms）并伴随 `scale .97→1`，退出 slow-exit（160ms）；严格保留 Radix 焦点陷阱、Esc 键退出与关闭后 DOM 卸载。
- **dropdown-menu** / **popover**：层级使用 `z-popover`（60）；进入/退出使用 `zoom-in-97`/`zoom-out-97`；暗色模式下使用 `--popover` 亮色表面（26% L），视觉上明确浮于 Card（22% L）与 Dialog 上方；浅色搭配细边与小阴影（`shadow-popover`）。
- **tooltip**：层级使用 `z-tooltip`（70）；默认保持 200ms 等待延迟；出现时伴随 4-6px 微位移与淡入（`slide-in-from-*`）；避免全文 tooltip 随光标乱晃。
- **scroll-area**：默认 `orientation="vertical"`，Viewport 直接子层强制块级 + `min-w-0`，避免 Radix `display:table` 撑宽导致 `truncate` 失效；需要横向滚动时显式传 `orientation="horizontal"` 或 `"both"`。滑块静止时细（4px），悬停或拖拽时变宽至 6px（`duration-moderate` 160ms 过渡）；停止滚动后通过 `forceMount` 与 Radix `data-state` 驱动 120ms 渐隐退出；不使用遮挡内容的边缘渐变蒙版。
- **alert**：内联提示横幅；变体 `info` / `warning` / `destructive` / `success`，只用语义 token；替换业务里手写 `bg-warning/15` 类横幅。
- **ClosableTabsTrigger**（`tabs.tsx`）：基于 Radix Tabs 的可关闭标签触发器；关闭钮用 `Button` ghost/icon（`asChild` 避免嵌套 button）；保留方向键切换与 ARIA；工作台标签栏使用。
- **resizable**：封装 `react-resizable-panels` 的 `Group` / `Panel` / 带 border token 与悬停态的拖拽手柄（`ResizableHandle`）；AppShell 三栏与工作台内容区 / 文件树分栏共用。手柄 hover（涵盖 `:hover` 与 `data-[separator=hover]`）、拖动（`data-[separator=active]`）与键盘焦点三态可见；细线外保留 10px 透明命中区（`after:w-2.5`）并配置 `z-sticky` 避免被邻接面板覆盖；不对拖动宽度加过渡，确保拖拽完全跟手。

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
5. **ToolStepGroup（工具步骤组）与 ToolStepRow**：相邻工具纯函数合并；折叠单行紧凑摘要，按中文名去重并聚合连续次数（`×N`）；支持运行中状态指示与自我修正 warning 标记；展开后无框分步骤行，二级折叠复用 TechnicalDetails 查看参数与结果。
6. **ToolCallCard（工具调用卡）**：独立工具中文名展示；running / success / error；折叠参数与结果。
6. **SystemNotice（系统提示卡）**：error / quota / stale / info 四型；可选操作按钮。
7. **RunStatusBar（运行状态条）**：「正在写{阶段}…」+ 可选「中断」。
8. **工作台标签栏 + 总览标签**：右栏多标签；固定「总览」展示四工序状态、当前版本与下一步；每道工序一个可关标签（再次打开则聚焦并更新版本/锚点）。`OpenArtifactTabInput.view` 可选初始视图（预览/源文件/对比），不持久化。
9. **ArtifactTabHeader（标签内容头）**：面包屑（工序 / 版本 / 锚点）+ `StatusIndicator` + 视图切换「预览 | 源文件 | 对比」（`tabs`）+ 紧凑 `VersionPicker` + 审阅入口（采用 / 要求修改；窄宽收进 `MoreActionsMenu`）+ 更多菜单。读取 `initialView` + `viewEpoch` 应用外部打开请求的初始视图。源文件为只读格式化 JSON（`SourceView` + `CopyTextButton`）；`CompareView` 对比所选版本与来源/上一版，默认可读正文，支持「正文 / JSON」与「只看变化」（规则见下文）。
10. **ArtifactPreview（产物预览）与 BoardPreview（分镜板）**：按阶段结构化渲染；强制换行防横向滚动。分镜板按场分组，展示场次小标题（场号、地点、时间）、镜号、景别、运镜、动作与画面、对白与声音、时长、设定引用名称与等宽 ID；画面提示词分蓝色镜头描写（model）与绿色设定注入（injected），配图例与单镜复制；顶部支持 Markdown 导出；待更新状态下提供黄色横幅与零模型重新拼装。
11. **RunSummaryCard（运行摘要）**：当前/最近运行文案、开始时间、耗时与用量、错误明细。
12. **ArtifactTree（产物文件树）**：工作台内容区右侧可拖拽收起的文件树（`resizable`）；按工序/版本/场次·设定·镜头展开；筛选用 `input`、滚动用 `scroll-area`、折叠用 `collapsible`；状态用 `StatusIndicator`；单击打开对应工序标签并定位锚点。

相关配套：SessionList、Composer、VersionPicker、MoreActionsMenu、ReviewPanel / ReviewActions、RatingDialog / RatingPanel。

### 版本对比

- **CompareView / CompareContent**：沿用 `Tabs` / `Switch`；正文按场次或设定条目展示变化，未变化项汇总为一行（如「S01、S03 未变化」），使用 `Collapsible` + `Button` 展开；「只看变化」同时隐藏未变化汇总与相同行。正文换行，JSON 使用等宽字体；新增/删除行及行内字符使用 `success` / `destructive` 浅底，配 `+` / `-` 标记。`CompareContent` 是对比视图内部的纯展示子组件。
- **文本化放在 `features/artifacts/lib/readable-text.ts`**：这些规则依赖四道工序的领域结构；通用的逐行算法保留在 `web/src/lib/json-diff.ts`。正文与 JSON 共用 `diffTextLines`，JSON 仍经 `diffFormattedJson` 格式化；`readable-diff` 以稳定 ID 对齐分组，条目移动按删除与新增显示，中文行内用 `diffChars` 标亮。
- **故事**：片名、一句话冲突、类型、受众、目标时长、起承转合、基调；保留已有幕名前缀。**剧本**：每场标题「场号 · 场景」、概要、动作「（动作）」、对白「角色：台词」。**设定集**：角色 / 道具 / 场景分类，编号与名称、固定外观、出场场次；角色还保留别名、定位与性格，避免这些字段的变化被隐藏。
- **分镜板**：读取两份指定版本的既有 Markdown 导出接口（复用 `renderBoardMarkdown`），仅提取导出的镜头正文并按场分组；不比较文档版本头、项目标题与来源版本元数据。保留运镜、动作、对白、引用、时长和完整提示词；围栏内原文不作为标题解析，不重新拼装、不读取当前采用上游。导出失败时展示错误，仍可切到 JSON 对比。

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
