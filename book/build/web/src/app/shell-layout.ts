import { createContext, useContext, useEffect, useState } from "react";

/** 工作台在窄宽展开文件树时，可请求外壳先收起项目栏腾出空间。 */
export type ShellLayoutApi = {
  sessionsCollapsed: boolean;
  collapseSessions: () => void;
};

export const ShellLayoutContext = createContext<ShellLayoutApi | null>(null);

export function useShellLayout(): ShellLayoutApi | null {
  return useContext(ShellLayoutContext);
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
