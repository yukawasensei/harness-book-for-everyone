import type { Stage } from "../../../src/contracts/index.js";

/**
 * @deprecated 全局顶栏已删除。T2 请改用 AppShell 的 projectTitle / modeLabel / settingsContent 等插槽。
 * 保留旧签名以免并行改 App.tsx 前类型断裂；渲染为空。
 */
export function StudioHeader(_props: {
  projectTitle?: string;
  runningStage?: Stage;
  modeLabel: string;
}) {
  return null;
}

export { CenterRailColumn, CenterRailHeader } from "./CenterRail";
export { LeftRailColumn, LeftRailHeader, LeftRailSettings } from "./LeftRail";
