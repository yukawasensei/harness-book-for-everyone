import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type AppShellProps = {
  left: ReactNode; center: ReactNode; right: ReactNode; hasProject?: boolean; className?: string;
  artifactsOpen?: boolean; onArtifactsOpenChange?: (open: boolean) => void;
  projectTitle?: string; modeLabel?: string; settingsContent?: ReactNode;
  connectionWarning?: string | null; onSearchProjects?: () => void; onCreateProject?: () => void; header?: ReactNode;
};

/** 工作台在窄宽展开文件树时，可请求外壳先收起项目栏腾出空间；栏头图标经此恢复。 */
export type ShellLayoutApi = {
  sessionsCollapsed: boolean;
  workbenchCollapsed: boolean;
  collapseSessions: () => void;
  expandSessions: () => void;
  toggleSessions: () => void;
  collapseWorkbench: () => void;
  expandWorkbench: () => void;
  toggleWorkbench: () => void;
};

export const ShellLayoutContext = createContext<ShellLayoutApi | null>(null);

export function useShellLayout(): ShellLayoutApi | null {
  return useContext(ShellLayoutContext);
}

export const LEFT_RAIL_STORAGE_KEY = "reelloom.shell.left-collapsed";
export const LEFT_RAIL_DEFAULT_WIDTH = 200;
export const LEFT_RAIL_COLLAPSED_WIDTH = 56;
export const LEFT_RAIL_MAX_WIDTH = 320;

export const CHAT_RAIL_STORAGE_KEY = "reelloom.shell.chat-width";
export const CHAT_RAIL_DEFAULT_WIDTH = 420;
export const CHAT_RAIL_MIN_WIDTH = 360;
export const CHAT_RAIL_MAX_RATIO = "60%";
export const WORKBENCH_MIN_WIDTH = 480;

/** 读取当前视口可用于三栏内容的净宽（扣除 2px 分隔线）。 */
export function readViewportNetWidth(): number {
  return typeof window !== "undefined" && typeof window.innerWidth === "number" ? Math.max(0, window.innerWidth - 2) : 0;
}

/** 按当前可用净宽钳制恢复的对话区宽度到 [360, min(60%净宽, 净宽-左栏-480)]，避免挤收工作台。 */
export function clampChatRestoreWidth(chatWidth: number, totalWidth: number, leftWidth: number): number {
  const safeChat = Math.max(CHAT_RAIL_MIN_WIDTH, Math.round(chatWidth));
  if (totalWidth <= 0) return safeChat;
  const safeTotal = Math.round(totalWidth);
  const maxChatPx = Math.min(Math.floor(safeTotal * 0.6), Math.max(CHAT_RAIL_MIN_WIDTH, safeTotal - Math.round(leftWidth) - WORKBENCH_MIN_WIDTH));
  return Math.max(CHAT_RAIL_MIN_WIDTH, Math.min(safeChat, maxChatPx));
}

/** 计算工作台收起/展开时三栏目标百分比，保证左栏宽度不变且展开时恢复原对话区宽度。 */
export function computeWorkbenchToggleLayout({
  totalWidth,
  leftWidth,
  chatWidth,
  collapsingRight,
}: {
  totalWidth: number;
  leftWidth: number;
  chatWidth: number;
  collapsingRight: boolean;
}): { sessions: number; chat: number; workbench: number } {
  const safeTotal = Math.max(1, Math.round(totalWidth));
  const safeLeftPx = Math.max(0, Math.round(leftWidth));
  const sessionsPct = (safeLeftPx / safeTotal) * 100;
  if (collapsingRight) {
    return {
      sessions: sessionsPct,
      chat: Math.max(0, 100 - sessionsPct),
      workbench: 0,
    };
  }
  const clampedChatPx = clampChatRestoreWidth(chatWidth, safeTotal, safeLeftPx);
  const chatPct = (clampedChatPx / safeTotal) * 100;
  return {
    sessions: sessionsPct,
    chat: chatPct,
    workbench: Math.max(0, 100 - sessionsPct - chatPct),
  };
}

/** 钳制右栏展开时对话区的 60% 上限，避免拖拽越界。 */
export function clampChatMaxWidth(chatWidth: number, totalWidth: number): number {
  if (totalWidth <= 0) return Math.round(chatWidth);
  return Math.min(Math.round(chatWidth), Math.floor(Math.round(totalWidth) * 0.6));
}

/** 构造工作台收起/展开的原子切换处理函数，一次性计算三栏目标布局并调用 setLayout，避免先 collapse 再等 effect 造成约束死锁。 */
export function createWorkbenchToggleHandler(opts: {
  getTotalWidth: () => number;
  getLeftWidth: () => number;
  getChatWidth: () => number;
  isRightCollapsed: () => boolean;
  setRightCollapsed: (collapsed: boolean) => void;
  setLayout: (layout: { sessions: number; chat: number; workbench: number }) => void;
  collapseRight: () => void;
  expandRight: () => void;
}): () => void {
  return () => {
    const collapsingRight = !opts.isRightCollapsed();
    const totalWidth = opts.getTotalWidth();
    opts.setRightCollapsed(collapsingRight);
    if (totalWidth > 0) {
      opts.setLayout(computeWorkbenchToggleLayout({
        totalWidth, leftWidth: opts.getLeftWidth(), chatWidth: opts.getChatWidth(), collapsingRight,
      }));
      return;
    }
    if (collapsingRight) opts.collapseRight();
    else opts.expandRight();
  };
}

/** 拖拽对话区超限（>60%）时，应用钳制后的三栏布局并持久化，保证实际宽度与存储值一致。 */
export function clampDraggedChatLayout(opts: {
  totalWidth: number;
  leftWidth: number;
  chatWidth: number;
  setLayout: (layout: { sessions: number; chat: number; workbench: number }) => void;
  writeWidth: (width: number) => void;
}): number {
  const clamped = clampChatMaxWidth(opts.chatWidth, opts.totalWidth);
  if (opts.totalWidth > 0 && opts.chatWidth > clamped) {
    opts.setLayout(computeWorkbenchToggleLayout({
      totalWidth: opts.totalWidth, leftWidth: opts.leftWidth, chatWidth: clamped, collapsingRight: false,
    }));
  }
  opts.writeWidth(clamped);
  return clamped;
}

/** 对话区 onResize 与 pointerup 共享：右栏展开时钳制到 60% 上限并同步布局与持久化宽度。 */
export function syncChatWidthOnResize(opts: {
  panelWidth: number;
  totalWidth: number;
  leftWidth: number;
  draggingChat: boolean;
  setLayout: (layout: { sessions: number; chat: number; workbench: number }) => void;
}): number {
  const clamped = clampChatMaxWidth(opts.panelWidth, opts.totalWidth);
  if (opts.draggingChat && opts.panelWidth > clamped) {
    return clampDraggedChatLayout({
      totalWidth: opts.totalWidth, leftWidth: opts.leftWidth, chatWidth: opts.panelWidth,
      setLayout: opts.setLayout, writeWidth: writeChatWidth,
    });
  }
  if (opts.draggingChat) writeChatWidth(clamped);
  return clamped;
}

/** 构造拖拽松手（pointerup）后的微任务钳制回调，确保实际宽度与持久化宽度均不超过 60% 上限。 */
export function schedulePointerUpChatClamp(opts: {
  canClamp: () => boolean;
  getChatWidth: () => number;
  getTotalWidth: () => number;
  getLeftWidth: () => number;
  setLayout: (layout: { sessions: number; chat: number; workbench: number }) => void;
  onClamped: (width: number) => void;
}): void {
  queueMicrotask(() => {
    if (!opts.canClamp()) return;
    const chatPx = opts.getChatWidth(), totalPx = opts.getTotalWidth();
    if (chatPx > clampChatMaxWidth(chatPx, totalPx)) {
      opts.onClamped(clampDraggedChatLayout({
        totalWidth: totalPx, leftWidth: opts.getLeftWidth(), chatWidth: chatPx,
        setLayout: opts.setLayout, writeWidth: writeChatWidth,
      }));
    }
  });
}

/** 读取对话区偏好宽度；未记录或无效时回退默认 420px。 */
export function readChatWidth(): number {
  if (typeof window === "undefined") return CHAT_RAIL_DEFAULT_WIDTH;
  try {
    const raw = window.localStorage.getItem(CHAT_RAIL_STORAGE_KEY);
    if (raw != null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= CHAT_RAIL_MIN_WIDTH) return Math.round(parsed);
    }
  } catch { /* 隐私模式或测试环境无 localStorage 时回退默认宽度 */ }
  return CHAT_RAIL_DEFAULT_WIDTH;
}

export function writeChatWidth(width: number): void {
  if (typeof window === "undefined" || !Number.isFinite(width)) return;
  try {
    const clamped = Math.max(CHAT_RAIL_MIN_WIDTH, Math.round(width));
    window.localStorage.setItem(CHAT_RAIL_STORAGE_KEY, String(clamped));
  } catch { /* 忽略写入失败 */ }
}

/** 读取左栏收起偏好；未记录时默认收起（56px 窄栏），不随视口宽度自动展开。 */
export function readLeftCollapsedPreference(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(LEFT_RAIL_STORAGE_KEY);
    if (raw === "false") return false;
    if (raw === "true") return true;
  } catch { /* 隐私模式或测试环境无 localStorage 时回退默认收起 */ }
  return true;
}

export function writeLeftCollapsedPreference(collapsed: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LEFT_RAIL_STORAGE_KEY, collapsed ? "true" : "false");
  } catch { /* 忽略写入失败 */ }
}

/** 订阅一个媒体查询；首帧同步读取，避免栏宽默认值闪动。 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, [query]);
  return matches;
}
