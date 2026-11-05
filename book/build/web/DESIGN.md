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
   - 方向卡（DirectionsCard）：与交稿卡同级的重点决策卡，`w-full max-w-2xl rounded-xl border`，结构化呈现 2–3 个故事候选方向、补充意见输入框与「按此方向写故事 / 跳过」推进按钮。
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
| `duration-moderate` / `duration-moderate-exit` | 160ms / 120ms | 下拉菜单展开收起、滚动条滑块变宽与显隐、折叠展开、列表跟随悬停滑移、标签滑块 |
| `duration-slow` / `duration-slow-exit` | 240ms / 160ms | 模态弹窗（Dialog / AlertDialog / Sheet）进入与退出 |
| `ease-out-fluid` | `cubic-bezier(0.23, 1, 0.32, 1)` | 进场、展开、减速到位的平滑缓动 |
| `ease-fluid` | `cubic-bezier(0.4, 0, 0.2, 1)` | 通用标准过渡缓动 |

`prefers-reduced-motion: reduce` 下强制去掉位移（translate）、缩放（scale）与高度展开位移动画，仅保留颜色、透明度与阴影反馈。

### 交互动效规则（Interaction Motions · V3b）

1. **跟随悬停（TreeRow、会话树、产物文件树）**：
   - 同一列表容器内共享一块轻 hover 背景（`bg-accent/50`），随指针平滑滑移到当前行（`duration-moderate`，`ease-out-fluid`），鼠标移出容器快速淡出（`duration-fast-exit`）。
   - 选中态（selected）背景持续显示，键盘焦点（focus-visible）使用独立描边环（`ring-ring ring-1`），两者与悬停互不干扰。
   - 不跨分组：项目树各项目的会话列表拥有独立跟随容器；项目列表本身拥有独立容器。
   - **绝不做空隙点击代理**：浮层设置 `pointer-events-none`，不遮挡行内改名、加号、展开箭头等动作按钮。
   - 展开、折叠或筛选变动后，通过尺寸监听与几何测算（`useFollowHighlight`）保持高亮位置实时对齐。
2. **标签滑块（TabsList / ClosableTabsTrigger / 工作台标签栏）**：
   - 选中底以 `duration-moderate` 平滑滑到当前标签，hover 状态以 `duration-fast` 轻扫，移出快速淡出。
   - 关闭按钮在 hover/focus 状态下清晰显现（opacity 60% → 100%），标签字宽与关闭命中区稳定（字重保持 `font-medium` 不变，彻底杜绝重排抖动）。
   - 1024px 视口下标签栏允许横向滚动，激活或新开标签时自动滚入可见区（`scrollIntoView({ block: "nearest", inline: "nearest" })`），边缘被遮挡一侧显示轻量渐变提示（`from-card to-transparent`，`pointer-events-none` 不遮挡操作）。
   - 关闭标签后选中态平滑稳定迁移。
3. **输入框自适应（Composer + Textarea）**：
   - 高度随内容行数自适应增长，起始保持两行（约 56px），增长至约 8 行（约 168px）后限制高度并开启内部滚动（`calculateComposerHeight`）；动态几何值通过 CSS 变量传导。
   - 聚焦时仅加强外层圆角卡片边框与环（`focus-within:border-ring/70`），文本框本身无内圈光斑。
   - 发送与中断按钮在 loading 态保持尺寸完全恒定（基于 Button `loading` 占位居中技术）。
   - 严格保留中文输入法组字防误发（IME composition 判断）、Enter 发送 / Shift+Enter 换行、运行锁与禁用语义。
4. **折叠动效（Collapsible 原语及业务复用）**：
   - 高度展开/收起统一做在 `CollapsibleContent` 原语内：内层 `collapsible-content-panel` 用 `grid-template-rows`（`0fr` ↔ `1fr`）过渡（展开 `duration-moderate`，收起 `duration-moderate-exit`，`ease-fluid`）；业务组件不各写一份。
   - **过渡不放在 Radix Content 节点**：测高时 Content 会被临时设 `transitionDuration=0s` / `animationName=none`，写在该节点上的过渡会被取消；Content 只做 `forceMount` 容器，由 `data-state` 驱动内层 panel。
   - 不用 height 关键帧：亦避开 Presence 依据 `animationName` 判断退场时的竞态。
   - **懒挂载**：首次展开前不挂载子内容；展开过一次后 `forceMount` 保持挂载，以便收起过渡仍有内容可动画。
   - **关闭可达性**：关闭且已挂载时设 `inert` + `aria-hidden`；`visibility` 在收起 `duration-moderate-exit` 结束后再 `hidden`，展开时立即 `visible`。
   - 触发行箭头旋转与展开高度节奏协调（`duration-moderate`）；中途反向由 transition 从当前值插值；展开内容不加额外厚框；新 SSE 步骤到来时不重播旧步骤动画。
   - `prefers-reduced-motion: reduce` 下全局把 `transition-property` 收窄为颜色类，grid/visibility 过渡随之失效，折叠与显隐瞬时切换。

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

1. **EmptyState（空状态）**：居中引导；标题「你想拍一部什么样的短片？」；内嵌 Composer；次要入口「先填写项目简报」（创建空项目并打开工作台简报标签，不改变直接发送点子的路径）；三张示例；底注交稿说明。
2. **PlanCard（计划卡，已废弃删除）**：v2 全面重构为四道工序（故事 → 剧本 → 设定集 → 分镜板），工序进度与状态统一收敛至工作台标签栏 + 总览标签与对话流交稿卡，废弃旧版六工序纵向计划卡。
3. **ReviewCard（交稿卡）**：学 Codex「已编辑 N 个文件」——标题「{工序} vN · 已交稿」+ `StatusIndicator`；剧本/分镜板列出重交/沿用/删除场号（`version_metadata.revision` / `SceneChanges`），故事/设定集显示「基于 vN 修改」或「首版」；超过 3 行用 `SceneChangeSummary`（`collapsible`）折叠。按钮「查看变更」（有 `revise_from` 时，打开对比视图）、「查看并审阅」（预览）。`openArtifactTab({ view })` 传初始视图。签字只在右栏 ReviewPanel。
3.1 **DirectionsCard（方向卡）**：故事阶段提出方向时在中栏时间线呈现（与 ReviewCard 同级），展示 2–3 个方向（标题、一句话冲突、主人公关键选择、结局、与简报适配、风险）。交互态支持单选、补充意见输入、主按钮「按此方向写故事」（未选时禁用，支持 loading 动效）、次要按钮「跳过，直接写故事」；提交后切为只读「已选 D2（附意见）」或「已跳过」；新方向集提出时旧卡显示为「已被新方向集替代」。纯函数抽至 `lib/direction-status`。
4. **SceneChangeSummary**：改动摘要行列表（重交/沿用/删除等）；超 3 行折叠「再显示 N 项」；交稿卡与场次变更展示共用。
5. **ToolStepGroup（工具步骤组）与 ToolStepRow**：相邻工具纯函数合并；折叠单行紧凑摘要，按中文名去重并聚合连续次数（`×N`）；支持运行中状态指示与自我修正 warning 标记；展开后无框分步骤行，二级折叠复用 TechnicalDetails 查看参数与结果。
6. **ToolCallCard（工具调用卡）**：独立工具中文名展示；running / success / error；折叠参数与结果。
6. **SystemNotice（系统提示卡）**：error / quota / stale / info 四型；可选操作按钮。
7. **RunStatusBar（运行状态条）**：「正在写{阶段}…」+ 可选「中断」。
8. **工作台标签栏 + 总览标签**：右栏多标签；固定「总览」展示四工序状态、当前版本与下一步；每道工序一个可关标签（再次打开则聚焦并更新版本/锚点）。`OpenArtifactTabInput.view` 可选初始视图（预览/源文件/对比），不持久化。**项目简报**标签（`kind: "brief"`，ID `brief`）：文件树顶部入口（无简报显示「未填写」）；查看按创作/制作规模/视觉风格/例外分组并标来源徽标；编辑整份 PUT 保存为新版本；持久化可选 `openBrief` / `briefVersion`，兼容旧数据。
9. **ArtifactTabHeader（标签内容头）**：面包屑（工序 / 版本 / 锚点）+ `StatusIndicator` + 视图切换「预览 | 源文件 | 对比」（`tabs`）+ 紧凑 `VersionPicker` + 审阅入口（采用 / 要求修改；窄宽收进 `MoreActionsMenu`）+ 更多菜单。读取 `initialView` + `viewEpoch` 应用外部打开请求的初始视图。源文件为只读格式化 JSON（`SourceView` + `CopyTextButton`）；`CompareView` 对比所选版本与来源/上一版，默认可读正文，支持「正文 / JSON」与「只看变化」（规则见下文）。
10. **ArtifactPreview（产物预览）与 BoardPreview（分镜板）**：按阶段结构化渲染；强制换行防横向滚动。分镜板按场分组，展示场次小标题（场号、地点、时间）、镜号、景别、运镜、动作与画面、对白与声音、时长、设定引用名称与等宽 ID；有 `purpose` 时弱化一行「意图：…」，旧板缺字段不显示；画面提示词分蓝色镜头描写（model）与绿色设定注入（injected），配图例与单镜复制；顶部支持 Markdown 导出；待更新状态下提供黄色横幅与零模型重新拼装。
11. **RunSummaryCard（运行摘要）**：当前/最近运行文案、开始时间、耗时与用量、错误明细。
12. **ArtifactTree（产物文件树）**：工作台内容区右侧可拖拽收起的文件树（`resizable`）；顶部「项目简报」+ 按工序/版本/场次·设定·镜头展开；筛选用 `input`、滚动用 `scroll-area`、折叠用 `collapsible`；状态用 `StatusIndicator`；单击打开对应工序或简报标签并定位锚点。
13. **DiagnosisPanel / DiagnosisResult（模型诊断）**：审阅区下方；「请模型诊断这一版」对 discarded 隐藏、运行中禁用；结果顶部固定「仅参考 · 由模型生成，不是评分」，展示摘要、读取范围与按严重度排序的问题列表（位置、引用块、问题/病因/处方、维度中文名复用 `SCORE_LABELS`）；可切换历史诊断；勾选问题后「按选中问题返工」走现有 `request-changes`（带 `diagnosis_issue_ids`）并开跑；无问题时显示「未发现问题（仅就已读范围）」。纯函数在 `lib/diagnosis-display` / `lib/diagnosis-rework`。
14. **BriefTab / BriefView / BriefForm（项目简报）**（`features/brief`）：查看与编辑；`BriefSourceBadge` 标用户/建议·未确认/已接受（建议注明「不会进入生成」）；`BriefVersionPicker` 对齐 VersionPicker 风格；字段元数据在 `lib/fields`；例外目标从采用设定集解析名称。
14.1 **根据点子起草**（`BriefDraftDialog` / `BriefQuestions`）：查看态与未填写态顶栏「根据点子起草」打开 Dialog 输入点子（预填中栏最近一条用户消息）；`POST /brief/draft` 启动独立起草运行，运行中按钮禁用；完成后刷新简报并提示「模型起草了 N 个建议字段，确认前不会进入生成」。有关键问题时在标签顶部展示选项卡（推荐项标「推荐」），采用后把「问题：答案」写入 `must_include` 且来源为 user（契约 questions 无字段关联）；已答折叠为只读。纯函数在 `lib/draft-answer`。

相关配套：SessionList、Composer、VersionPicker、MoreActionsMenu、ReviewPanel / ReviewActions、RatingDialog / RatingPanel、DiagnosisPanel、BriefSourceBadge、BriefDraftDialog。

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
