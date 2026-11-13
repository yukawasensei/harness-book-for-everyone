# 织影 Reelloom · 设计系统规范

## 1. 栏宽与分栏策略

界面采用三栏，以稿件阅读和决定为主线；不设全局顶栏。三栏头部均为 `h-11`（44px），水平内边距为 `px-panel`（16px）。

- **左栏（项目）**：栏头放品牌、搜索与新建图标；主体为项目列表；偏好设置在栏底。
- **中栏（对话）**：栏头显示当前项目名及项目栏、工作台的展开切换；主体为消息与工具步骤，底部为输入框；连接警告仅在断连时出现。
- **右栏（产物工作台）**：栏头整合五阶段导航、当前版本与状态、视图和工具图标；主体显示稿件，底部放决定栏；文件树从工作台右侧展开。

| 视口档位 | 默认展开策略 | 尺寸约束 | 交互说明 |
|---|---|---|---|
| **宽屏档（≥1280px）** | 左栏默认 200px，中栏 400px，右栏 840px | 左栏最小 180px，中栏最小 260px，右栏展开时最小 500px | 默认值由分栏组件按可用空间分配，实际宽度随视口及拖拽变化 |
| **中屏档（1024px～1279px）** | 左栏默认收起，中栏默认 360px，右栏 664px | 中栏与右栏沿用上述最小值 | 从中栏头恢复项目栏；文件树根据工作台自身宽度选择呈现方式 |
| **窄屏档（<1024px）** | 主界面显示中栏；「会话」「产物」按钮分别打开左右 Sheet | 会话 Sheet 宽 `min(20rem, 90vw)`；产物 Sheet 宽 `min(28rem, 95vw)` | Sheet 是窄屏的栏目入口；文件树仍由 `ArtifactTreePanel` 呈现 |

- **手动调整**：项目栏与工作台支持收起和拖拽；默认策略只用于挂载时的布局，不据此持续重置用户操作。
- **文件树退让**：工作台内容宽度 ≥720px 时并排展开，正文面板最小 360px，文件树最小 200px、最大占内容区 50%；不足 720px 时改为工作台内右侧覆盖面板，无遮罩，不挤压正文布局。文件树默认收起，具体状态记忆见第 10 节。

## 2. 三层表面与边框规则

界面采用三层表面体系，容器主要依靠 1px 细线边框（`border`）与背景色差建立层级。

### 三层表面架构
- **L0 导航与底层（Sidebar / Muted）**：左栏项目列表、工作台文件树；以 1px 细线与主画布分隔，内部不加封闭卡片外框。
- **L1 主画布（Background）**：核心阅读区与对话流底色。**正文、助手消息、附属说明（审阅说明、模型诊断、运行摘要）不加框**，直接平铺在画布上，段落之间仅用细横线（`border-t border-border/60`）或自然垂直间距组织，彻底消除容器套容器的嵌套感。
- **L2 交互与决策层（Card / Popover / Input）**：需要用户输入、选择或人工决策的独立实体。

### 边框使用规则
什么时候必须使用完整边框（`border`）：
1. **输入区域**：Composer 输入框、表单 Input、Textarea 等等待用户键入的容器；
2. **选择项与选项组**：方向卡候选选项（带单选圆圈指示器）、关键问题选项等提供交互选择的容器；
3. **交稿条目与方向选择**：交稿条目（ReviewCard，仅提供打开入口）、方向卡（DirectionsCard，未决定时提供选择与推进操作）；
4. **浮层与弹窗**：Dialog、Popover、DropdownMenu、Sheet 等浮于表面的独立交互容器。

正文阅读区（故事段落、剧本场次）、助手对话正文、附属审阅说明与诊断结果**一律不加完整边框**。

### 阴影规范
D 版提供 `shadow-paper` 托起纸面、`shadow-card` 作为卡片微投影；仅提供 token，不在 R1 修改业务组件。浮层沿用 `shadow-popover`、`shadow-modal`；`shadow-modal` 映射纸面多层阴影。实心按钮沿用 `shadow-xs`（映射 `shadow-card`），按下使用 `shadow-press` / `shadow-press-strong`。

## 3. 排版刻度（`styles/globals.css` @theme）

### 字体

- `font-sans` / `--font-sans`：`Inter`、`Noto Sans SC`，再回退 Apple / Windows 系统无衬线字体；用于工具外壳与对话流。
- `font-serif` / `--font-serif`：`Noto Serif SC`、`Songti SC`、`STSong`、`SimSun`、`Georgia`、`serif`；供稿件标题与人物小传使用，R1 仅接入主题，不改调用方。
- `font-mono` / `--font-mono`：`JetBrains Mono`、系统等宽字体；用于编号、耗时、场次与代码。
- 字体均按本地安装情况匹配，无外部网络字体请求；未安装时逐级回退，界面仍可阅读。

### 字号 token

字号映射 D 版 11 / 12 / 13 / 14 / 16 / 18 / 26px，保留既有 20px 兼容档；业务组件根据层级选用：

| Utility | 字号 / 行高 | 用途 |
|---|---|---|
| `text-2xs` | 11px / 16px | 相对时间戳、工具组用时、技术明细（不用于阅读正文与状态词） |
| `text-xs` | 12px / 18px | 辅助摘要与参数、代码与 JSON 预览、状态文字（最低 12px） |
| `text-ui` | 13px / 20px | 导航与界面控件、交稿条目、左栏标题、菜单项、按钮、表单 Input/Textarea、Badge、Tooltip、工作台标签与树行 |
| `text-sm` | 14px / 23px | 核心阅读正文基准、对话消息、Composer 输入文字、设定与分镜正文 |
| `text-base` | 16px / 26px | 故事正文与区块标题、剧本场次小标题 |
| `text-lg` | 18px / 28px | 面板大标题、弹窗大标题、空状态引导标题 |
| `text-xl` | 20px / 28px | 关键欢迎页标题 |
| `text-2xl` | 26px / 32px | 首页主标题、稿件片名主标题 |
| `font-mono text-xs` | 等宽 12px | 角色/道具/场景 ID（如 `C01`, `S01-01`）、JSON 键值与代码段 |

## 4. 颜色与语义 Token

**冷调石墨灰 + 深钴蓝重点色，不用暖黄**。表面、文字、状态与重点色以 D-final 定稿为基础；亮暗辅助文字按补充要求调整至 AA，暗色不沿用截图中的中灰纸面。

### 表面与文字

| 语义 token / utility | 亮色 | 暗色 |
|---|---|---|
| `background`（外壳） | `#eceef1` | `#16181d` |
| `sidebar` | `#e5e8ec` | `#13151a` |
| `chat`（对话区底） | `#f4f5f7` | `#1a1d23` |
| `desk`（工作台底） | `#e2e5ea` | `#121418` |
| `paper`（纸面） | `#fcfdff` | `#1e2128` |
| `paper-card` / `secondary` / `muted` | `#f5f7fa` | `#252932` |
| `card`（输入等交互表面） | `#ffffff` | `#22262e` |
| `popover` | `#ffffff` | `#252932` |
| `foreground` / `card-foreground` / `popover-foreground` / `sidebar-foreground` | `#181b20` | `#eceff4` |
| `secondary-foreground`（次要文字） | `#474e59` | `#b0b7c3` |
| `muted-foreground`（辅助文字） | `#606774` | `#8b93a1` |
| `border` / `input`（边线） | `rgba(24,27,32,.13)` | `rgba(236,239,244,.12)` |
| `accent`（控件轻悬停底） | `rgba(24,27,32,.045)` | `rgba(236,239,244,.055)` |

`accent-foreground` 沿用正文墨色；重点色由 `primary` 承担。`paper`、`paper-card`、`desk`、`chat` 均接入 Tailwind，可用 `bg-paper` 等 utility。暗色纸面比工作台亮一级，禁止改为中灰。

### 主按钮与重点色

| Token | 亮色 | 暗色 |
|---|---|---|
| `primary` / `ring` | `#2b4c7e` | `#6b93ce` |
| `primary-hover` | `#223d66` | `#7ea3d8` |
| `primary-foreground` | `#f8fafc` | `#10141b` |

主按钮默认文字对比度：亮色 **8.23:1**，暗色 **5.88:1**；hover 使用独立的 `primary-hover`，不以透明度替代定稿色值。重点色用于主操作、当前阶段、当前项目、链接与光球，以及纸面上的眉标和编号（C01、P01、L01 等，按 D-final）；除此之外不用重点色。读稿待决定时，决定栏采用按钮保持阅读流程中唯一的实心主操作。

### 状态 token

新增四组 `--{adopted|pending|running|error}-{text|subtle|border}`，均接入 Tailwind；D 版 `writing` 映射产品 `running`。Badge 直接提供四个同名变体，文字、浅底与边框分别取相应 token。

| 状态 | 亮色：文字 / 浅底 / 边框 | 暗色：文字 / 浅底 / 边框 |
|---|---|---|
| `adopted` | `#1f5e43` / `#eaf3ee` / `#c2ddd0` | `#7cc4a4` / `rgba(82,166,129,.14)` / `rgba(124,196,164,.28)` |
| `pending` | `#7d5112` / `#f7f1e5` / `#e3d2b2` | `#ddb06b` / `rgba(198,146,68,.14)` / `rgba(221,176,107,.28)` |
| `running` | `#254370` / `#edf2f8` / `#c6d4e6` | `#8eb1e3` / `rgba(107,147,206,.15)` / `rgba(142,177,227,.30)` |
| `error` | `#8c2d2d` / `#f9ecec` / `#e4c2c2` | `#e08b8b` / `rgba(200,100,100,.15)` / `rgba(224,139,139,.30)` |

既有 `success` / `warning` / `info` / `destructive` 的 `-text` 与 `-subtle` 分别映射 adopted / pending / running / error；状态点沿用 D 版各状态 dot 色。待审阅的低饱和赭石仅表达状态，不用于全局纸面或重点色。

提示词来源仍使用独立 `model` / `injected` 语义：亮色 `#3b639e` / `#2f7d5b`，暗色 `#6b93ce` / `#52a681`。调用方保持来源用途，不作为通用正文色。

### 对比度验证与使用边界

按 sRGB 相对亮度计算，暗色纸面为 `#1e2128`，卡片为 `#252932`；三档文字均不额外降低透明度：

| 文字档位 | 暗色值 | 对纸面对比度 | 对纸面卡片对比度 |
|---|---|---|---|
| 正文 `foreground` | `#eceff4` | **13.98:1** | **12.64:1** |
| 次要 `secondary-foreground` | `#b0b7c3` | **7.98:1** | **7.22:1** |
| 辅助 `muted-foreground` | `#8b93a1` | **5.21:1** | **4.71:1** |

D 原稿辅助色 `#7d8594` 在深石墨纸面只有 4.34:1，本轮按补充要求改为 `#8b93a1`。眉标、计数、编号应直接使用三档语义文字色，不附加降低透明度的样式。

四类状态文字相对自身浅底：亮色最低 **6.11:1**；暗色浅底叠加各石墨表面后最低 **4.80:1**，均达到小字 AA 4.5:1。

亮色 `muted-foreground` 从 D 原色 `#6e7785` 调深为 **`#606774`**。取原色 HSL 色相约 216.52°、饱和度约 9.465%，仅降低亮度并量化为 8 位 sRGB；这是该路径上满足所有下列底色 AA 的最浅色值。受最不利底色 `desk: #e2e5ea` 约束，下一档更浅色 `#606874` 对工作台只有 **4.4587:1**，不达标。验收使用未四舍五入的比值判断 ≥4.5，不额外降低文字透明度。

| 亮色底面 | 色值 | 辅助文字 `#606774` 对比度 |
|---|---|---|
| 纸面 `paper` | `#fcfdff` | **5.5922:1** |
| 纸面卡片 `paper-card` / `muted` / `secondary` | `#f5f7fa` | **5.3033:1** |
| 对话区 `chat` | `#f4f5f7` | **5.2175:1** |
| 侧栏 `sidebar` | `#e5e8ec` | **4.6306:1** |
| 工作台 `desk` | `#e2e5ea` | **4.5071:1** |
| 外壳 `background` | `#eceef1` | **4.8966:1** |
| 输入与浮层 `card` / `popover` | `#ffffff` | **5.6916:1** |

以上为不透明 token 配色的对比度；正文、状态及暗色 token 保持既定值。

## 5. 间距基数与圆角规范

### 间距基数
基于 4px 模块化步进体系：
- **紧凑控件**：默认按钮与 Input 高 36px（`h-9`），sm 按钮 32px（`h-8`），菜单项、项目行与文件树行最小 32px（`min-h-list-row`），交稿条目最小 40px（`min-h-delivery-row`）；
- **密度 token**：`--spacing-list-row` 32px、`--spacing-delivery-row` 40px、`--spacing-panel` 16px、`--spacing-chat-item` 20px；对应 `min-h-list-row`、`min-h-delivery-row`、`p-panel` / `px-panel`、`gap-chat-item` / `space-y-chat-item`。三栏头、项目列表与文件树筛选区使用 16px 水平边距；对话流使用 20px 条目间距，水平边距为 16px，`sm` 起为 24px；稿件正文容器保留 `p-3`（12px）。
- **组件内部间距**：控件内边距 `px-2.5 py-1` 至 `px-3 py-1.5`，卡片内边距 `p-3.5`（14px）；
- **文档排版间距**：故事四幕与剧本场次垂直间距采用 `space-y-6`（24px），段落小标题与正文间距 `space-y-1.5` 到 `space-y-2`。

### 圆角收敛
- **控件**（Button、Input、Badge、Select）：`rounded-md`（6px）；
- **交互卡片**（ReviewCard、DirectionsCard、BoardShotCard、单题卡）：`rounded-lg`（8px）；
- **浮层与大容器**（Dialog、Sheet、Composer 外框）：`rounded-xl`（12px）；
- **微型标签与单行代码块**：`rounded`（4px）。

## 6. 动效刻度与交互动效规则

所有过渡与动画时长收敛为统一刻度，严禁在业务组件中手写任意时长。Motion 使用 `motion/react`，根节点挂 `MotionConfig reducedMotion="user"`。`lib/motion.ts` 导出 `fast` / `moderate` / `slow` 及 `fastExit` / `moderateExit` / `slowExit`，duration 与 CSS 同值（Motion 单位为秒），spring bounce 默认 0，仅 `slow` 为 0.12；保留现有预设结构：

| Token | 时长 / 曲线 | 用途 |
|---|---|---|
| `duration-fast` / `duration-fast-exit` | 100ms / 60ms | 按钮悬停与按下、小反馈、菜单项、标签切换 |
| `duration-moderate` / `duration-moderate-exit` | 180ms / 120ms | 下拉菜单展开收起、滚动条滑块变宽与显隐、折叠展开、列表跟随悬停滑移、标签滑块 |
| `duration-slow` / `duration-slow-exit` | 320ms / 160ms | 模态弹窗（Dialog / AlertDialog / Sheet）进入与退出 |
| `ease-out-fluid` | `cubic-bezier(0.23, 1, 0.32, 1)` | 进场、展开、减速到位的平滑缓动 |
| `ease-fluid` | `cubic-bezier(0.23, 1, 0.32, 1)` | 通用标准过渡缓动 |

D 版 100 / 180 / 320ms 映射既有 fast / moderate / slow；定稿未另定退出时长，退出沿用原有更快档（60 / 120 / 160ms）。`fadeIn`、`fadeInUp`（4px）、`expandHeight` 为常用预设；业务组件优先调用 `hooks/use-motion-presets.ts` 的 `useMotionPresets()` 再将预设展开到 motion 元素。`motionPresets(true)` 将位移与高度展开换为透明度；不要仅依赖 MotionConfig 处理高度。

`prefers-reduced-motion: reduce` 下强制去掉位移（translate）、缩放（scale）与高度展开位移动画，仅保留透明度过渡；布局变化即时完成。

键盘导航与分栏拖拽即时响应；项目列表与阶段导航的指针反馈使用共享背景过渡。减少动态效果时不做布局滑移，具体行为如下。

### 交互动效规则
1. **列表反馈**：
   - 文件树沿用共享轻 hover 背景（`bg-accent/50`）及独立选中态、焦点环。
   - 项目列表使用 `LayoutGroup` 和共享背景；键盘焦点优先于悬停，悬停优先于选中项目。指针移动使用 `fast`（100ms），移出后回到选中项目；键盘与减少动态效果时即时定位，不做布局滑移。
   - 背景层设 `pointer-events-none`，行内操作与焦点环独立保留。
2. **阶段导航与标签**：
   - 工作台固定五阶段，不可关闭；导航单行横向滚动，激活项自动滚入可见区。指针选择通过 Motion 共享背景使用 `moderate`（180ms），键盘切换不滑移；减少动态效果时仅淡入。
   - 通用 Tabs 保留自身的选中底反馈；不再把工作台描述为可关闭的稿件多标签栏。
3. **输入框自适应（Composer + Textarea）**：
   - 高度随内容行数自适应增长，文本区域从 56px 增长至 168px，超过上限开启内部滚动（`composer-height.ts`）；
   - 聚焦时仅加强外层圆角卡片边框与环（`focus-within:border-ring/70`），文本框本身无内圈光斑；
   - 发送与停止按钮均为 32px；发送中以光球替换内容并保持尺寸，运行中切换为描边停止按钮；
   - 严格保留中文输入法组字防误发（IME composition 判断）、Enter 发送 / Shift+Enter 换行。
4. **折叠动效（Collapsible 原语及业务复用）**：
   - 使用 `CollapsibleContent` 的折叠区由原语处理高度展开/收起：内层面板用 `grid-template-rows`（`0fr` ↔ `1fr`）过渡（展开 `duration-moderate`，收起 `duration-moderate-exit`，`ease-fluid`）；
   - 首次展开前懒挂载；展开后保持挂载以便收起过渡；关闭时设 `inert` + `aria-hidden`；
   - 触发行箭头旋转与展开高度节奏协调（`duration-moderate`）。工具步骤与步骤详情直接使用 Motion 的 `expandHeight` 预设。
5. **分栏与加载反馈**：
   - 项目栏与并排文件树展开使用 `moderate`，收起使用 `moderateExit`；拖拽或键盘输入立即结束过渡，动画中间值不写入保存宽度。
   - `AgentOrb` 是全站统一的加载图形；SVG 粒子环绕周期为 3.2s，核心呼吸周期为 2.4s。减少动态效果时冻结为静态光球，保留运行状态语义。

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

| Token | 亮色 | 暗色 |
|---|---|---|
| `shadow-paper` / `shadow-modal` | `0 1px 2px rgba(18,22,28,.05), 0 10px 28px rgba(18,22,28,.07), 0 0 0 1px rgba(18,22,28,.06)` | `0 2px 6px rgba(0,0,0,.28), 0 14px 36px rgba(0,0,0,.38), 0 0 0 1px rgba(236,239,244,.065)` |
| `shadow-card` / `shadow-xs` | `0 1px 2px rgba(18,22,28,.04)` | `0 1px 2px rgba(0,0,0,.22)` |
| `shadow-popover` | `0 6px 18px rgba(18,22,28,.09), 0 1px 3px rgba(18,22,28,.05)` | `0 8px 24px rgba(0,0,0,.45), 0 0 0 1px rgba(236,239,244,.08)` |
| `shadow-press` | `inset 0 1px 2px rgba(18,22,28,.08)` | 同亮色 |
| `shadow-press-strong` | `inset 0 1px 2px rgba(18,22,28,.22)` | 同亮色 |

## 8. 通用 UI 原语规范（`components/ui`）

- **Card**：容器原语；`default`（`rounded-lg border bg-card`，无静态阴影，收敛至 8px 圆角）与 `plain`（`border-0 shadow-none bg-transparent py-0` 无框内容流，供正文阅读去框化复用）。
- **Badge**：用于需要独立辨识的状态或来源；默认 13px（`text-ui`）、`rounded-md border px-2 py-0.5`。变体为 `default` / `secondary` / `outline` / `success` / `warning` / `destructive` / `info` / `adopted` / `pending` / `running` / `error`，语义状态使用 `-subtle` 底色与 `-text` 文字色。阶段版本状态使用行内文字，左栏仅显示待办点或光球，不给每个状态额外套徽标；运行结束状态可用 `text-xs`（12px）。
- **Button**：变体含 `default` / `secondary` / `outline` / `subtle` / `destructive` / `ghost` / `link`。按下采用 token 化内收阴影（`active:shadow-press` / `active:shadow-press-strong`），原语不缩放整按钮；Composer 与方向按钮保留自身 `active:scale-[0.96]`。`loading` 保留不可见子内容占位，并居中显示 14px `AgentOrb`，同时禁用按钮、设置 `aria-busy`。
- **Dialog** / **Sheet**：层级使用 `z-modal`（50）与 `z-overlay`（40）；圆角 12px（`rounded-xl`）；进入 slow（320ms）伴随 `scale .97→1`，退出 slow-exit（160ms）。
- **DropdownMenu** / **Popover**：层级使用 `z-popover`（60）；暗色下使用 `--popover` 表面（`#252932`），视觉上浮于 Card（`#22262e`）上方；浅色搭配细边与小阴影（`shadow-popover`）。
- **Tooltip**：层级使用 `z-tooltip`（70）；默认保持 200ms 等待延迟；出现时伴随 4-6px 微位移与淡入。
- **ScrollArea**：默认 `orientation="vertical"`，子层块级 + `min-w-0`；滑块静止时细（4px），悬停或拖拽时变宽至 6px；停止滚动后 120ms 渐隐退出。
- **Alert**：内联提示横幅；变体 `info` / `warning` / `destructive` / `success`，使用独立 `-subtle` 与 `-text` 状态色 token，确保对比度 ≥ 4.5:1。
- **Resizable**：封装 `react-resizable-panels`，拖拽手柄三态可见，细线外保留 10px 透明命中区并配置 `z-sticky`；手柄拖动跟手无过渡延时。

## 9. 通用业务组件（`components/common`）

- **StatusIndicator**：小圆点 + 可选中文文案。输入为状态枚举，映射至相应状态语义色与中文标签；圆点保留主状态色，文字升级为 12px（`text-xs`）并改用独立状态文字色 token（`-text`），确保对比度达标；按枚举取色，不按中文文案匹配。`showLabel` 支持 `true` / `false` / `"auto"`（窄栏仅显示圆点）。
- **TreeRow**：文件树复用的行外观（缩进、选中、焦点、`min-w-0`），业务树行覆盖为 `min-h-list-row`；行内标题 truncate，状态与操作钮 `shrink-0`。左栏项目列表使用独立的 `ProjectList` / `ProjectThreadGroup`。
- **AgentOrb**：统一加载图形，替代 `Loader2` 等转圈图标；默认 `md` 为 20px，`sm` 为 14px，项目列表使用 12px。颜色绑定主题 `primary`；独立显示时提供状态说明，按钮内作展示图形，由按钮的 `aria-busy` 表达加载。
- **CopyTextButton**：复制纯文本到剪贴板，成功后短暂显示「已复制」。

## 10. 业务模块与界面设计

### 项目列表（`features/sessions`）
- **项目行**：每个项目一行，最小高 32px；13px 标题截断，右侧 11px 等宽相对时间保持可见。选中标题加粗；待审阅或待选择方向时显示待办点，运行时显示 12px 光球。
- **列表操作**：搜索与新建在左栏头；搜索打开后自动聚焦 32px 高输入框，Escape 关闭并清空搜索词。列表使用独立滚动区，不再展开会话分支或在项目行堆叠状态徽标。
- **交互反馈**：同一列表共享一块背景，按焦点、悬停、选中顺序定位；键盘焦点保留独立描边，运行标记保留可访问说明。

### 对话流（`features/chat`）
- **层级分明**：未决定的方向卡保留候选选择与推进操作；交稿条目压为单行；助手正文无框；工具步骤折叠为轻量行。初始历史直接显示，新到的消息使用 `fadeInUp`。
- **连续助手消息合并**：同一轮连续多条助手发言只在首条渲染助手图标与时间抬头，后续发言隐藏抬头（`showHeader=false`）。
- **交稿条目（ReviewCard）**：`w-full max-w-2xl min-h-delivery-row rounded-lg border px-3.5 py-2 text-ui`，展示阶段、版本与审阅状态，右侧为文字「打开」或「查看」。采用移到右栏决定栏；被新版本取代的条目降低对比，仍可打开。
- **方向卡（DirectionsCard）**：未决定时为单层 Card，内边距 14px，标题 13px；候选项有单选圆圈，选中带实心标记。实心主操作为「按此方向写故事」，次要操作为描边「跳过，直接写故事」。已选择或跳过后收为可展开单行，展开只读查看原选择与补充意见。
- **工具步骤组（ToolStepGroup）**：相邻调用合并，消息或提示隔开分组。运行时默认展开，显示光球、当前动作与最近一步摘要；完成后折叠行显示中性灰「处理了 N 步」。已自动修正的拒绝不把组标题标为警告，详情保留原因与重试记录；未修正的失败使用错误色。展开后以左侧细线组织步骤，每步可进一步展开参数和结果。
- **工具组用时**：非运行组按 `max(结束时间) − min(开始时间)` 计算，包括只有一步的组；末尾以等宽 11px、秒数一位小数显示。优先用 `startedAt` / `endedAt`（兼容服务端蛇形字段），旧记录仅有 `at` 时作起止兜底。缺少有效起止或结果 ≤0 时不显示，不以整轮运行耗时代替。
- **输入框（Composer）**：底部固定区域内使用 `rounded-xl border border-border/80 bg-card/60 p-2.5`，文本区无边框，字号 14px，高度 56～168px。底部左侧为真实模型名（12px），右侧发送与停止按钮均为 32px；输入上限 8000 字符，保留 IME 防误发、Enter 发送与 Shift+Enter 换行。修改目标在输入区上方显示为 13px 圆角标签，诊断问题可单独移除。
- **空状态（EmptyState）**：居中放置轻量场记板图标与 26px 大标题，说明为 14px；“补充项目简报（可选）”以高可读链接呈现；示例卡细描边无重阴影。

### 产物工作台与正文排版（`features/artifacts`）
- **单行栏头（ArtifactTabHeader / WorkbenchTabBar）**：版本、状态、预览/源文件/对比、放大、文件树与更多合并到 44px 阶段导航行；空间不足时阶段区横向滚动，工具图标保持右侧。采用操作放在正文滚动区之外的底部决定栏。
- **故事（Story）**：无框结构化文档排版，`text-2xl` 片名大标题 → 单行属性条（类型·受众·时长）→ `border-l-2` 左竖线引述块呈现一句话冲突 → 起承转合四幕带 `text-xs` 小标题独立段落（正文 `text-base` 16/26px）→ 底部基调注脚。
- **剧本（Script）**：章节流自然阅读排版，去除每场独立外框和生硬的“动作”药丸；场次标题升级为 `text-base`；动作行通栏 `text-sm text-muted-foreground`，角色对白 `text-sm pl-4` 缩进且说话人加粗；保留场次锚点、改稿浅底高亮与重交标记。
- **设定集（Bible）**：档案卡保留单层规整边框，内部彻底去除子框；分组标题 `text-base`、条目名 `text-base font-bold`、编号等宽辅助显示；固定描述升级为 `text-sm` 正文独立键值块，出场场次与性格定位层级分明。
- **分镜板（Board）**：镜头卡保留单层边框，卡内机位、运镜、动作、对白、实体改为紧凑双列对齐排布，压减卡片高度；提示词合并至同一个浅底容器（`bg-muted/30 rounded-lg p-3`）内，去除厚生硬边框与双盒嵌套，以微型蓝点 `[镜头]`（`text-model`）与绿点 `[设定]`（`text-injected`）区分来源，提示词字号提升至 `text-sm leading-relaxed`；保留单镜复制与导出。
- **运行与检查中的附属区（ReviewPanel / DiagnosisPanel / RunSummaryCard）**：通过细横线（`border-t border-border/60 pt-3`）和小标题组织；审阅历史、诊断与运行摘要收进检查抽屉，不在阅读正文下重复堆叠。保留操作与「仅供参考」声明。

### RD 栏头、决定栏与检查契约

- **栏头**：右栏固定为简报、故事、剧本、设定、分镜五阶段；当前阶段显示版本与状态，下拉列出各版状态。每阶段按项目记住 version/anchor/view。图标组为预览/源/对比、放大、文件树、更多。
- **文件树（ArtifactTreePanel）**：栏头「文件树」按钮再次点击收起；并排模式可拖拽左侧分隔条调宽，也可拖到收起。默认宽 260px、最小 200px；工作台内容宽 720px 为并排/内部覆盖的切换点，覆盖时宽度不超过内容区。无遮罩、不使用文件树 Sheet，也无常驻收起条；关闭时不可聚焦，稿件持续挂载。按项目将 `{ open, width }` 存入 localStorage 的 `reelloom.workbench.tree-panel.${projectId}`，刷新或回到项目时恢复；受空间约束时保留偏好宽度。节点点击定位稿件后保持面板展开，文件夹展开集合另按项目保存；没有记忆时仅显示顶层。
- **决定栏**：首次采用显示「采用 vN，开始写下一阶段」，最后阶段为「采用 vN」；切换采用版显示「改用这一版」并二次确认。仅在当前查看版本未被采用、审阅状态为 `pending` 且没有运行时显示；已采用、已丢弃、待修改或运行中隐藏。决定栏位于正文滚动区外，`px-panel py-3`，采用按钮高 32px、字号 13px；读稿时只保留这一实心主操作。丢弃移入更多菜单，改稿经输入框提交，不再提供「要求修改」按钮与弹窗。
- **运行与检查**：更多菜单打开右侧抽屉，分本版检查与项目运行记录；目标固定为当前 stage/version。打开不自动调用模型，需明确点击诊断。完整审阅历史在本版检查顶部。
- **输入框标签**：目标跟随右栏稿件；已有未发文字时冻结，发送成功后恢复跟随，失败保留文字与标签。简报或无稿件不显示修改目标。勾选诊断问题带入目标与问题计数，移除诊断仅清问题；提交保留诊断与问题 ID，存在暂存时复用续跑选择。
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

界面操作图标统一使用 `lucide-react`；加载图形使用专用 `AgentOrb`，不使用转圈图标。全局 `.lucide` 统一 `stroke-width: 1.75`，不逐项传参。尺寸只用 `size-3`（12px 行内指示）、`size-3.5`（14px 控件）、`size-4`（16px 栏头操作与实体标题），按钮命中面积独立于图标尺寸。警告与拒绝统一 `AlertCircle`，展开用 `ChevronDown`，进入用 `ChevronRight`，关闭用 `X`；状态点用 span 或 Circle。结构字符 ›、▾、▼、● 及按钮 × 不用于界面；文本间隔 ·、省略 … 和计数 ×N 保留。
