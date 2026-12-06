# 织影 Reelloom · 设计系统规范

## 1. 栏宽与分栏策略

界面采用三栏结构，以自然对话与真实工作区文件读写为主线；不设全局顶栏。三栏头部均为 `h-11`（44px），水平内边距为 `px-panel`（16px）。

- **左栏（项目）**：栏头放左栏收展图标、品牌、搜索与新建图标；主体按时间分组的项目列表；偏好设置在栏底。
- **中栏（对话）**：栏头显示当前项目名；主体对话流列宽约 `48rem`（`max-w-3xl`），底部停靠待处理提问/交稿卡与输入框；连接警告仅在断连时出现。
- **右栏（工作面板）**：可开关的真实文件浏览器（文件树 + 多标签文件浏览与编辑 + 快照）；收展按钮固定在窗口右上角；右栏收起时对话区占满剩余宽度。

| 视口档位 | 默认展开策略 | 尺寸约束 | 交互说明 |
|---|---|---|---|
| **宽屏档（≥1280px）** | 左栏默认收起（56px，展开 200px），中栏默认 420px，右栏占剩余 | 左栏最小 180px，中栏最小 360px、最大 60%，右栏展开时最小 480px | 中栏支持自适应拖拽并记忆宽度；右栏收起时中栏占满剩余宽度 |
| **中屏档（1024px～1279px）** | 左栏默认收起，中栏默认 420px，右栏最小 480px | 中栏与右栏沿用上述最小值 | 从左栏顶部恢复项目栏，右上角按钮切换工作面板；不溢出、不出横向滚动 |
| **窄屏档（<1024px）** | 主界面显示中栏；「会话」「工作区」按钮分别打开左右 Sheet | 会话 Sheet 宽 `min(20rem, 90vw)`；工作面板 Sheet 宽 `min(28rem, 95vw)` | Sheet 是窄屏的栏目入口 |

- **手动调整**：项目栏与工作面板支持收起和拖拽；默认策略只用于挂载时的布局，不据此持续重置用户操作。

## 2. 四级表面与边框规则

参考 Hachi Bot 的表面语言，界面采用四级冷中性表面（H≈220°），容器依靠 1px 发丝线（`hairline` / `border`）与轻微表面层级建立结构，克制阴影。

### 四级表面架构
- **L0 导航与底层（`--surface-0` / `bg-sidebar`）**：左栏项目列表、工作面板文件树底；以 1px 发丝线与主画布分隔。
- **L1 主画布（`--surface-1` / `bg-chat`）**：核心对话流与阅读底色。助手正文、过程步骤不加外框，直接平铺在画布上，避免容器套容器。
- **L2 次级轻量块（`--surface-2` / `bg-secondary` / `bg-bubble-user`）**：用户气泡、步骤摘要底、已回答记录单行条。
- **L3 浮起交互层（`--surface-3` / `bg-card` / `bg-popover`）**：输入框卡片、停靠提问卡/交稿卡、弹窗、下拉菜单、左栏选中项（`shadow-session-active`）。
- **稿件纸面（`--paper` / `--paper-card`）**：右侧稿件预览保留纸面层级与 `font-serif` 衬线标题。

## 3. 排版刻度（`styles/globals.css` @theme）

### 字体

- `font-sans` / `--font-sans`：`Inter`、`Noto Sans SC`，再回退 Apple / Windows 系统无衬线字体；用于工具外壳与对话流。
- `font-serif` / `--font-serif`：`Noto Serif SC`、`Songti SC`、`STSong`、`SimSun`、`Georgia`、`serif`；供稿件标题与正文纸面预览使用。
- `font-mono` / `--font-mono`：`JetBrains Mono`、系统等宽字体；用于编号、耗时、场次与代码。
- 字体均按本地安装情况匹配，无外部网络字体请求；未安装时逐级回退，界面仍可阅读。

### 字号 token

| Utility | 字号 / 行高 | 用途 |
|---|---|---|
| `text-2xs` | 11px / 16px | 相对时间戳、工具用时、快捷键标识 |
| `text-xs` | 12px / 18px | 辅助摘要与参数、代码与状态文字（最低 12px） |
| `text-ui` | 13px / 20px | 导航与界面控件、左栏项目名、菜单项、按钮、表单输入、文件树行 |
| `text-sm` | 14px / 23px | 核心阅读正文基准、对话消息、Composer 输入文字 |
| `text-base` | 16px / 26px | 故事正文与区块标题、剧本场次小标题 |
| `text-lg` | 18px / 28px | 面板大标题、弹窗大标题、空状态引导标题 |
| `text-xl` | 20px / 28px | 关键欢迎页标题 |
| `text-2xl` | 26px / 32px | 首页主标题、稿件片名主标题 |

## 4. 颜色与语义 Token

**冷中性石墨灰（H≈220°），无彩色重点色，状态色低饱和**。亮色与暗色均保证所有表面上 `muted-foreground` 与状态文字对比度 ≥ 4.5:1。

### 表面与文字

| 语义 token / utility | 亮色 | 暗色 |
|---|---|---|
| `surface-0` / `sidebar` | `#f7f8fa` | `#16181c` |
| `surface-1` / `chat` | `#ffffff` | `#131518` |
| `surface-2` / `secondary` / `muted` | `#f4f5f7` | `#1a1c20` |
| `surface-3` / `card` | `#ffffff` | `#202227` |
| `bubble-user` | `#f0f1f4` | `#23252a` |
| `background`（外壳） | `#f7f8fa` | `#131518` |
| `desk`（工作面板底） | `#f3f5f8` | `#131518` |
| `paper` / `paper-card` | `#fcfcfc` / `#f6f7f9` | `#1c1e23` / `#23262c` |
| `popover` | `#ffffff` | `#262930` |
| `foreground` | `#14171f` | `#eceef2` |
| `secondary-foreground` | `#454b57` | `#b4b9c3` |
| `muted-foreground` | `#5c6370` | `#9298a4` |
| `hairline` / `border` / `input` | `rgba(15,23,42,.07)` / `.10` / `.12` | `rgba(255,255,255,.08)` / `.10` / `.12` |
| `accent`（控件轻悬停底） | `rgba(15,23,42,.045)` | `rgba(236,238,242,.06)` |

### 主按钮与状态 token

| Token | 亮色 | 暗色 |
|---|---|---|
| `primary` / `primary-hover` / `primary-foreground` | `#1c2028` / `#11141a` / `#fafafa` | `#e6e8ec` / `#f3f4f6` / `#131518` |

四组 `--{adopted|pending|running|error}-{text|subtle|border}` 保持低饱和度语义，亮暗两套均保证文字与浅底对比度 ≥ 4.5:1。

## 5. 间距基数与圆角规范

- **紧凑控件**：默认按钮与 Input 高 36px（`h-9`），sm 按钮 32px（`h-8`），菜单项、项目行与文件树行最小 32px（`min-h-list-row`），交稿条目最小 40px（`min-h-delivery-row`）。
- **密度 token**：`--spacing-list-row` 32px、`--spacing-delivery-row` 40px、`--spacing-panel` 16px、`--spacing-chat-item` 20px。
- **圆角收敛**：控件 `rounded-md`（6px）、交互卡片与项目行 `rounded-lg`（8px）、浮层与 Composer 外框 `rounded-xl`（12px）、微标签 `rounded`（4px）。

## 6. 动效刻度与克制原则

不加装饰性动效，仅保留与交互反馈直接相关的过渡，根节点挂 `MotionConfig reducedMotion="user"`：
- `duration-fast` / `duration-fast-exit`：100ms / 60ms
- `duration-moderate` / `duration-moderate-exit`：180ms / 120ms
- `duration-slow` / `duration-slow-exit`：320ms / 160ms
- `ease-out-fluid` / `ease-fluid`：`cubic-bezier(0.23, 1, 0.32, 1)`
- `prefers-reduced-motion: reduce` 下取消位移与缩放，仅保留透明度过渡。

## 7. 浮层层级与阴影刻度

- **Z-Index**：`z-sticky`（30）、`z-overlay`（40）、`z-modal`（50）、`z-popover`（60）、`z-tooltip`（70）。
- **阴影**：`shadow-card` / `shadow-xs`（轻量单层卡片）、`shadow-popover`（菜单与弹出层）、`shadow-session-active`（左栏选中态）、`shadow-paper` / `shadow-modal`（纸面与模态窗）、`shadow-press` / `shadow-press-strong`（按下内收）。

## 8. 通用 UI 原语与业务组件

- **Button / Card / Badge / Dialog / AlertDialog / DropdownMenu / Popover / Tooltip / ScrollArea / Alert / Resizable / Collapsible**：沿用 `components/ui`，保持 token 驱动与 `aria-*` 可访问性。
- **StatusIndicator**：小圆点 + 可选中文状态文案（支持 `waiting`「待处理」等枚举）。
- **AgentOrb**：全站统一加载态图形（12px / 14px / 20px），替代转圈图标。

## 9. 业务模块与界面设计

### 左栏项目列表（`features/sessions`）
- 按时间分组：`今天` / `近 7 天` / `更早`。
- 每行显示项目标题、紧凑相对时间；运行中显示 12px `AgentOrb`，有待答提问卡或待审交稿卡时显示待处理圆点。
- 悬停或键盘聚焦显示操作菜单（重命名、删除）；运行中禁止删除。
- 收起时展示 56px 窄栏图标，保留搜索与新建入口。

### 中栏对话流与输入区（`features/chat`）
- **过程行（`ProcessLine`）**：每轮运行一条可折叠过程行（如「已运行 2m31s」），展开后显示中文工具步骤、文件改动（点击调用 `openFileTab` 打开 diff）与校验结果（含修改提示）。参照 `AgentProcessLine` 阅读锁：用户正在框选文字、聚焦内部或向上滚动阅读时，本轮结束不自动折叠。
- **提问卡（`QuestionCard`）与交稿卡（`DeliveryCard`）**：停靠在输入框上方。提问卡支持数字键 `1`–`4` 快捷选择并可在确认后提交，回答后在时间线收为单行记录。交稿卡列出摘要与可点开预览的交付文件，提供「采用」与「要求修改」；若采用时返回 `409 version_conflict`，提示变更文件并支持「按当前版本采用」。
- **输入框（`Composer`）**：`/` 唤出技能选择（`/api/skills`），`@` 引用工作区文件（`/api/projects/:id/files`）；运行中禁用发送并显示「停止」按钮；保留中文 IME 组字保护、Enter 发送与 Shift+Enter 换行。

### 右栏工作面板（`features/workbench`）
- 由 `WorkPanel` 组件承载真实文件树、多标签浏览/编辑/对比与快照入口；通过 `openFileTab({ projectId, path, mode, base?, target? })` 响应对话区的文件点击。

## 10. 图标

界面操作图标统一使用 `lucide-react`；全局 `.lucide` 统一 `stroke-width: 1.5`。不使用 emoji 或结构字符代替图标组件。
