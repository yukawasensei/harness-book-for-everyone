import { createContext, useContext, useEffect, useState } from "react";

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
