# 织影 Reelloom · 设计系统规范

## 1. 栏宽与分栏策略

界面采用三栏（项目会话、对话流、产物工作台），文件树在右栏内部以可收起面板展开（不遮罩、不覆盖正文），形成响应式布局，以稿件深度阅读为中心：

| 视口档位 | 默认展开策略 | 正文可读宽度保障 | 交互说明 |
|---|---|---|---|
| **宽屏档（≥1280px / 1440px）** | 左栏约 200px；中栏约 400px；右栏工作台约 840px；右侧文件树面板默认收起，由栏头图标展开 | 正文区约 765px 可读宽 | 宽敞展开，以稿件深度阅读为核心 |
| **中屏档（1024px ~ 1279px）** | 左栏默认收起（0px，顶栏提供展开切换）；中栏约 360px；右栏工作台约 662px；右侧文件树面板默认收起 | 正文区约 589px 可读宽（远超 ≥460px 底线） | 优先保证稿件正文宽度；工作台正文面板设 `minSize={460}` 底线保护 |
| **更窄档（<1024px，如 900px）** | 侧栏转为抽屉（Sheet）；中栏与工作台单列切换 | 全宽阅读 | 窄窗口沿用抽屉模式与单列布局 |

- **尊重手动操作**：默认分栏策略仅决定初次加载挂载态。用户手动点击展开/折叠或拖拽调整栏宽后，由组件状态保持，系统绝不强行弹回或重置。
- **退让与防挤压策略**：在 1024px 视口下若用户手动展开左侧项目栏（200px），系统优先压缩中栏对话流至约 320px（中栏下限 `minSize={260}`）；若用户强行四栏全开，工作台正文面板锁定在 `minSize={460}` 底线，杜绝稿件被挤成细条。

## 2. 三层表面与边框规则

界面采用严格的三层表面体系，全面去除容器静态阴影，依靠 1px 细线边框（`border`）与背景色差建立层级。

### 三层表面架构
- **L0 导航与底层（Sidebar / Muted）**：左栏会话树、工作台文件树；以 1px 细线与主画布分隔，内部不加封闭卡片外框。
- **L1 主画布（Background）**：核心阅读区与对话流底色。**正文、助手消息、附属说明（审阅说明、模型诊断、运行摘要）不加框**，直接平铺在画布上，段落之间仅用细横线（`border-t border-border/60`）或自然垂直间距组织，彻底消除容器套容器的嵌套感。
- **L2 交互与决策层（Card / Popover / Input）**：需要用户输入、选择或人工决策的独立实体。

### 边框使用规则
什么时候必须使用完整边框（`border`）：
1. **输入区域**：Composer 输入框、表单 Input、Textarea 等等待用户键入的容器；
2. **选择项与选项组**：方向卡候选选项（带单选圆圈指示器）、关键问题选项等提供交互选择的容器；
3. **需要人决策的核心卡片**：交稿卡（ReviewCard，带审核操作）、方向卡（DirectionsCard，带推进主按钮）；
4. **浮层与弹窗**：Dialog、Popover、DropdownMenu、Sheet 等浮于表面的独立交互容器。

正文阅读区（故事段落、剧本场次）、助手对话正文、附属审阅说明与诊断结果**一律不加完整边框**。

### 阴影规范
全面去除交互卡片与容器的 `shadow-sm` 静态阴影。仅保留浮层投影（`shadow-popover`、`shadow-modal`）与按钮按下内阴影（`shadow-press`）。

## 3. 排版刻度（`styles/globals.css` @theme）

所有字号一律使用下表刻度，严禁在业务组件中散落任意值：

| Utility | 字号 / 行高 | 用途 |
|---|---|---|
| `text-2xs` | 11px / 16px | 相对时间戳、微型角标（不用于正文与状态词） |
| `text-xs` | 12px / 18px | 辅助摘要与参数、代码与 JSON 预览、状态文字（最低 12px） |
| `text-ui` | 13px / 20px | 导航与界面控件、交稿条目、左栏标题、菜单项、按钮、Input/Textarea、Badge、Tooltip、工作台标签与树行 |
| `text-sm` | 14px / 23px | 核心阅读正文基准、对话消息正文、设定与分镜正文 |
| `text-base` | 16px / 26px | 故事正文与区块标题、交稿卡/方向卡标题、总览卡片标题、剧本场次小标题 |
| `text-lg` | 18px / 28px | 面板大标题、弹窗大标题、空状态引导标题 |
| `text-xl` | 20px / 28px | 关键欢迎页标题 |
| `text-2xl` | 24px / 32px | 首页主标题、稿件片名主标题 |
| `font-mono text-xs` | 等宽 12px | 角色/道具/场景 ID（如 `C01`, `S01-01`）、JSON 键值与代码段 |

## 4. 颜色与语义 Token

### 主按钮（保持石墨色）
- **浅色模式**：深石墨色底（`oklch(0.28 0.01 260)`）搭配近纯白字（`primary-foreground`），对比度约 14.2:1；
- **暗色模式**：柔和浅灰石墨色底（`oklch(0.82 0.012 255)`）搭配深炭灰字（`oklch(0.18 0.01 260)`），对比度约 10.8:1，消除刺眼大白块；
- **主操作唯一**：同一交互上下文（如工具栏、交稿卡、方向卡）同屏仅保留 1 个实心石墨色主操作按钮（如“采用并开始写剧本”、“按此方向写故事”），次要操作降为 `secondary`、`outline` 或 `subtle`。

### 状态色（`*-text` / `*-subtle`）
状态文字与底色拆分为独立 token，禁止使用低对比度的透明度直出：
- **状态文字色**：`--warning-text`、`--success-text`、`--destructive-text`、`--info-text`，浅暗两套定义，确保在各自背景和 subtle 底色上文字对比度稳定 ≥ 4.5:1；
- **状态浅底色**：`--warning-subtle`、`--success-subtle`、`--destructive-subtle`、`--info-subtle`，用于徽标底色、横幅底色及轻量高亮；
- 状态圆点保留使用原状态色（`warning`、`success`、`destructive`、`info`）。

### 蓝绿提示词语义专一性
- **蓝色（`model`）**：仅代表提示词中由模型生成的镜头描写；
- **绿色（`injected`）**：仅代表提示词中由规则程序注入的设定集内容；
- 蓝绿两色严格专用于分镜板画面提示词来源，不作通用界面装饰色或正文高亮。

### 暗色模式调优
- **表面梯级**：Sidebar（最深 16% L） < Background（18% L） < Card（22% L） < Muted/Accent（25-28% L） < Popover（26% L）。
- **反差控制**：暗色下调 `--muted-foreground`（`oklch(0.66 0.01 260)`）避免抢戏，对比度保持 ≥4.5:1；下调 `--border`（`oklch(0.26 0.008 260)`），让分割线自然融入暗底。

## 5. 间距基数与圆角规范

### 间距基数
基于 4px 模块化步进体系：
- **紧凑控件**：默认按钮与 Input 高 36px（`h-9`），sm 按钮 32px（`h-8`），菜单项与列表行 ≥32px（`min-h-list-row`），交稿条目约 40px（`min-h-delivery-row`）；
- **密度 token**：`--spacing-list-row` 32px、`--spacing-delivery-row` 40px、`--spacing-panel` 16px、`--spacing-chat-item` 20px；对应 `min-h-list-row`、`min-h-delivery-row`、`p-panel` / `px-panel`、`gap-chat-item` / `space-y-chat-item`。栏内边距 16px、中栏条目间距 20px，由后续业务布局接入。
- **组件内部间距**：控件内边距 `px-2.5 py-1` 至 `px-3 py-1.5`，卡片内边距 `p-3.5`（14px）；
- **文档排版间距**：故事四幕与剧本场次垂直间距采用 `space-y-6`（24px），段落小标题与正文间距 `space-y-1.5` 到 `space-y-2`。

### 圆角收敛
- **控件**（Button、Input、Badge、Select）：`rounded-md`（6px）；
- **交互卡片**（ReviewCard、DirectionsCard、BoardShotCard、单题卡）：`rounded-lg`（8px）；
- **浮层与大容器**（Dialog、Sheet、Composer 外框）：`rounded-xl`（12px）；
- **微型标签与单行代码块**：`rounded`（4px）。

## 6. 动效刻度与交互动效规则

所有过渡与动画时长收敛为统一刻度，严禁在业务组件中手写任意时长。Motion 使用 `motion/react`，根节点挂 `MotionConfig reducedMotion="user"`。`lib/motion.ts` 导出 `fast` / `moderate` / `slow` 及 `fastExit` / `moderateExit` / `slowExit`，duration 与 CSS 同值（Motion 单位为秒），spring bounce 默认 0，仅 slow 为 0.12：

| Token | 时长 / 曲线 | 用途 |
|---|---|---|
| `duration-fast` / `duration-fast-exit` | 80ms / 60ms | 按钮悬停与按下、小反馈、菜单项、标签切换 |
| `duration-moderate` / `duration-moderate-exit` | 160ms / 120ms | 下拉菜单展开收起、滚动条滑块变宽与显隐、折叠展开、列表跟随悬停滑移、标签滑块 |
| `duration-slow` / `duration-slow-exit` | 240ms / 160ms | 模态弹窗（Dialog / AlertDialog / Sheet）进入与退出 |
| `ease-out-fluid` | `cubic-bezier(0.23, 1, 0.32, 1)` | 进场、展开、减速到位的平滑缓动 |
| `ease-fluid` | `cubic-bezier(0.4, 0, 0.2, 1)` | 通用标准过渡缓动 |

退出使用对应的更快档（60 / 120 / 160ms）。`fadeIn`、`fadeInUp`（4px）、`expandHeight` 为常用预设；业务组件优先调用 `hooks/use-motion-presets.ts` 的 `useMotionPresets()` 再将预设展开到 motion 元素。`motionPresets(true)` 将位移与高度展开换为透明度；不要仅依赖 MotionConfig 处理高度。

`prefers-reduced-motion: reduce` 下强制去掉位移（translate）、缩放（scale）与高度展开位移动画，仅保留透明度过渡；布局变化即时完成。

高频操作（列表导航、标签切换、快捷入口）与键盘触发的操作不加动画；拖拽必须即时跟手。下面的悬停背景只用于低频指针反馈，不用于键盘导航；既有滑块应由后续业务任务按此规则接入。

### 交互动效规则
1. **跟随悬停（TreeRow、会话树、产物文件树）**：
   - 同一列表容器内共享一块轻 hover 背景（`bg-accent/50`），随指针平滑滑移到当前行（`duration-moderate`，`ease-out-fluid`），鼠标移出容器快速淡出（`duration-fast-exit`）。
   - 选中态（selected）背景持续显示，键盘焦点（focus-visible）使用独立描边环（`ring-ring ring-1`），两者与悬停互不干扰。
   - 浮层设置 `pointer-events-none`，不遮挡行内改名、加号、展开箭头等动作按钮。
2. **标签滑块（TabsList / ClosableTabsTrigger / 工作台标签栏）**：
   - 选中底以 `duration-moderate` 平滑滑到当前标签，hover 状态以 `duration-fast` 轻扫，移出快速淡出。
   - 关闭按钮在 hover/focus 状态下清晰显现，标签字重保持 `font-medium` 不变，杜绝重排抖动。
   - 标签栏支持横向滚动，激活或新开标签时自动滚入可见区。
3. **输入框自适应（Composer + Textarea）**：
   - 高度随内容行数自适应增长，起始两行（约 56px），增长至约 8 行后限制高度并开启内部滚动；
   - 聚焦时仅加强外层圆角卡片边框与环（`focus-within:border-ring/70`），文本框本身无内圈光斑；
   - 发送与中断按钮在 loading 态保持尺寸恒定；
   - 严格保留中文输入法组字防误发（IME composition 判断）、Enter 发送 / Shift+Enter 换行。
4. **折叠动效（Collapsible 原语及业务复用）**：
   - 高度展开/收起统一做在 `CollapsibleContent` 原语内：内层面板用 `grid-template-rows`（`0fr` ↔ `1fr`）过渡（展开 `duration-moderate`，收起 `duration-moderate-exit`，`ease-fluid`）；
   - 首次展开前懒挂载；展开后保持挂载以便收起过渡；关闭时设 `inert` + `aria-hidden`；
   - 触发行箭头旋转与展开高度节奏协调（`duration-moderate`）。

## 7. 浮层层级与阴影刻度

### 浮层层级刻度（Z-Index Tokens）
| Token | 值 | 对应原语与用途 |
|---|---|---|
| `z-sticky` | 30 | 吸顶工具栏、分栏固定头、分栏拖拽手柄命中层 |
| `z-overlay` | 40 | 弹窗背景遮罩（使用 `--overlay` / `bg-overlay` token：浅色 40% 黑，暗色 80% 黑） |
| `z-modal` | 50 | 模态弹窗（Dialog、AlertDialog、Sheet） |
| `z-popover` | 60 | 弹出层与菜单（Popover、DropdownMenu） |
| `z-tooltip` | 70 | 悬停提示（Tooltip） |

### 阴影与按下刻度（Shadow Tokens）
| Token | 值 | 用途 |
|---|---|---|
| `shadow-popover` | `0 1px 2px oklch(0 0 0 / 0.05), 0 4px 12px oklch(0 0 0 / 0.08)` | 菜单、Popover、Tooltip 微投影 |
| `shadow-modal` | `0 1px 3px oklch(0 0 0 / 0.08), 0 8px 24px oklch(0 0 0 / 0.12)` | 模态弹窗（Dialog / AlertDialog / Sheet）中深度投影 |
| `shadow-press` | `inset 0 1px 2px oklch(0 0 0 / 0.08)` | 浅底/描边按钮按下内收阴影（outline / subtle / secondary / ghost） |
| `shadow-press-strong` | `inset 0 1px 2px oklch(0 0 0 / 0.22)` | 深色/实色按钮按下内收阴影（default / destructive） |

## 8. 通用 UI 原语规范（`components/ui`）

- **Card**：容器原语；`default`（`rounded-lg border bg-card`，无静态阴影，收敛至 8px 圆角）与 `plain`（`border-0 shadow-none bg-transparent py-0` 无框内容流，供正文阅读去框化复用）。
- **Badge**：状态徽标；控件文字 13px（`text-ui`），状态色使用独立的 `-subtle` 底色与 `-text` 文字色，保证在浅暗背景上对比度均 ≥ 4.5:1。
- **Button**：变体含 `default` / `secondary` / `outline` / `subtle` / `destructive` / `ghost` / `link`。按下采用 token 化内收阴影（`active:shadow-press` / `active:shadow-press-strong`），不对整按钮 scale，布局稳定；支持 `loading` 属性在加载态保持按钮宽度恒定。
- **Dialog** / **Sheet**：层级使用 `z-modal`（50）与 `z-overlay`（40）；圆角 12px（`rounded-xl`）；进入 slow（240ms）伴随 `scale .97→1`，退出 slow-exit（160ms）。
- **DropdownMenu** / **Popover**：层级使用 `z-popover`（60）；暗色下使用 `--popover` 表面（26% L），视觉上明确浮于 Card（22% L）上方；浅色搭配细边与小阴影（`shadow-popover`）。
- **Tooltip**：层级使用 `z-tooltip`（70）；默认保持 200ms 等待延迟；出现时伴随 4-6px 微位移与淡入。
- **ScrollArea**：默认 `orientation="vertical"`，子层块级 + `min-w-0`；滑块静止时细（4px），悬停或拖拽时变宽至 6px；停止滚动后 120ms 渐隐退出。
- **Alert**：内联提示横幅；变体 `info` / `warning` / `destructive` / `success`，使用独立 `-subtle` 与 `-text` 状态色 token，确保对比度 ≥ 4.5:1。
- **Resizable**：封装 `react-resizable-panels`，拖拽手柄三态可见，细线外保留 10px 透明命中区并配置 `z-sticky`；手柄拖动跟手无过渡延时。

## 9. 通用业务组件（`components/common`）

- **StatusIndicator**：小圆点 + 可选中文文案。输入为状态枚举，映射至相应状态语义色与中文标签；圆点保留主状态色，文字升级为 12px（`text-xs`）并改用独立状态文字色 token（`-text`），确保对比度达标；按枚举取色，不按中文文案匹配。`showLabel` 支持 `true` / `false` / `"auto"`（窄栏仅显示圆点）。
- **TreeRow**：文件树与项目会话树共用的行外观（缩进、选中、焦点、`min-w-0`）；行内标题 truncate，状态与操作钮 `shrink-0`。
- **CopyTextButton**：复制纯文本到剪贴板，成功后短暂显示「已复制」。

## 10. 业务模块与界面设计

### 对话流（`features/chat`）
- **层级分明**：交稿卡与方向卡最重（完整边框+主操作），助手消息次之（无框正文直接平铺在画布上），工具步骤最轻（步骤组折叠时单行文案，展开后无框分步骤）。
- **连续助手消息合并**：同一轮连续多条助手发言只在首条渲染助手图标与时间抬头，后续发言自动隐藏抬头（`showHeader=false`），减少视觉打断。
- **交稿卡（ReviewCard）**：对话流中的核心重点卡片，`w-full max-w-2xl rounded-xl border`，细边框分割线清晰区分场次摘要与审阅操作；未采用状态下“查看并审阅”为主按钮，已采用状态为次要按钮。
- **方向卡（DirectionsCard）**：与交稿卡同级的重点决策卡，`w-full max-w-2xl rounded-xl border`，结构化呈现候选方向；每个候选单选项目提供明确可见的圆圈指示器，选中/已选带实心标记；主操作为实心“按此方向写故事”，次要操作为“跳过，直接写故事”。
- **工具步骤组（ToolStepGroup）**：相邻工具调用自动合并为一个步骤组，折叠时一行展示状态与摘要，含被拒绝且自我修正的步骤时标亮 warning；展开后每步为无边框细行。
- **输入框（Composer）**：统一圆角卡片，外层包裹 `rounded-xl border border-border bg-card`，内嵌无边框自适应文本框与底部工具行，发送按钮具有加载恒宽保障。
- **空状态（EmptyState）**：居中放置轻量场记板图标与 24px 大标题，说明为 14px；“补充项目简报（可选）”以高可读链接呈现；示例卡细描边无重阴影。

### 产物工作台与正文排版（`features/artifacts`）
- **单行规整工具栏（ArtifactTabHeader）**：标签栏下方紧随单行规整工具条（宽栏单行贯通；窄栏 < 560px 时规则折为两行，第一行版本与状态，第二行主操作与更多菜单）；同屏仅保留 1 个实心石墨色主操作按钮（“采用并开始写剧本”等），文案保持完整不缩写。
- **故事（Story）**：无框结构化文档排版，`text-2xl` 片名大标题 → 单行属性条（类型·受众·时长）→ `border-l-2` 左竖线引述块呈现一句话冲突 → 起承转合四幕带 `text-xs` 小标题独立段落（正文 `text-base` 16/26px）→ 底部基调注脚。
- **剧本（Script）**：章节流自然阅读排版，去除每场独立外框和生硬的“动作”药丸；场次标题升级为 `text-base`；动作行通栏 `text-sm text-muted-foreground`，角色对白 `text-sm pl-4` 缩进且说话人加粗；保留场次锚点、改稿浅底高亮与重交标记。
- **设定集（Bible）**：档案卡保留单层规整边框，内部彻底去除子框；分组标题 `text-base`、条目名 `text-base font-bold`、编号等宽辅助显示；固定描述升级为 `text-sm` 正文独立键值块，出场场次与性格定位层级分明。
- **分镜板（Board）**：镜头卡保留单层边框，卡内机位、运镜、动作、对白、实体改为紧凑双列对齐排布，压减卡片高度；提示词合并至同一个浅底容器（`bg-muted/30 rounded-lg p-3`）内，去除厚生硬边框与双盒嵌套，以微型蓝点 `[镜头]`（`text-model`）与绿点 `[设定]`（`text-injected`）区分来源，提示词字号提升至 `text-sm leading-relaxed`；保留单镜复制与导出。
- **附属区（ReviewPanel / DiagnosisPanel / RunSummaryCard）**：打破三层卡片嵌套堆叠，改为通过细横线（`border-t border-border/60 pt-3`）和小标题组织的内容注脚段落，平滑串联，完整保留操作与“仅供参考”边界声明。

### RD 栏头、决定栏与检查契约

- **栏头**：右栏固定为简报、故事、剧本、设定、分镜五阶段；当前阶段显示版本与状态，下拉列出各版状态。每阶段按项目记住 version/anchor/view。图标组为预览/源/对比、放大、文件树、更多。
- **文件树**：栏头按钮展开右栏内部面板，无遮罩；点击节点定位稿件并保持面板状态，不再使用常驻收起条或文件树抽屉。窄屏沿用既有单列与 Sheet 策略。
- **决定栏**：首次采用显示「采用 vN，开始写下一阶段」，最后阶段为「采用 vN」；切换采用版显示「改用这一版」并二次确认。已采用当前版、已丢弃、待修改、运行中不显示。每个上下文只保留一个实心主操作。
- **运行与检查**：更多菜单打开右侧抽屉，分本版检查与项目运行记录；目标固定为当前 stage/version。打开不自动调用模型，需明确点击诊断。完整审阅历史在本版检查顶部。
- **输入框标签**：目标跟随右栏稿件；已有未发文字时冻结，发送成功后恢复跟随，失败保留文字与标签。清除目标回到普通消息，简报或无稿件不显示。勾选诊断问题带入目标与问题计数，移除诊断仅清问题；提交保留诊断与问题 ID，存在暂存时复用续跑选择。
- **信息承接**：改稿摘要在正文元数据行下，点击切到对比；被取代的交稿条目变灰且仍可打开，已选或已跳过方向收为可展开单行。模型与连接信息使用真实配置，只有断连才在中栏显示警告。

### 项目简报（`features/brief`）
- **稀疏呈现**：未填写的空字段与空分组完全不占位，只展示真实填写的字段。
- **来源徽标**：常规“用户”来源在行内静默隐藏，仅突出有决策意义的“建议·未确认”和“已接受”。
- **问题与起草**：关键问题采用浅底单层框，采用按钮使用次要样式，全局主操作保持唯一。

### 运行记录（`features/runs`）
- **运行摘要**：采用紧凑 4 列网格（工序、模型、时间、耗时、轮数、用量），压缩垂直占位。
- **事件列表**：“展开内容”与“原始 JSON”收纳进标题行右侧，卡片上下内边距缩减至 `py-2.5`。
- **结束状态**：运行状态徽标文字规范为 `text-xs`，辅助状态保持 12px，交互徽标使用 13px。

### 版本对比（`CompareView` / `CompareContent`）
- **单层滚动**：去除内部高度限制与局部滚动，对比内容随外层面板自然滚动，消除双重滚动条。
- **差异高亮**：正文字号提升至 `text-sm leading-relaxed`，JSON 模式维持 `font-mono text-xs`；新增/删除行及行内字符使用 `success` / `destructive` 浅底与 `+` / `-` 标记。
- **未变项折叠**：未变化项汇总为单行折叠行，支持一键展开与“只看变化”过滤。

## 11. 图标

仅使用 lucide-react；全局 `.lucide` 统一 `stroke-width: 1.75`，不逐项传参。尺寸只用 `size-3`（12px 行内指示）、`size-3.5`（14px 控件）、`size-4`（16px 实体标题），按钮命中面积独立于图标尺寸。警告与拒绝统一 `AlertCircle`，展开用 `ChevronDown`，进入用 `ChevronRight`，关闭用 `X`；状态点用 span 或 Circle。结构字符 ›、▾、▼、● 及按钮 × 不用于界面；文本间隔 ·、省略 … 和计数 ×N 保留。
