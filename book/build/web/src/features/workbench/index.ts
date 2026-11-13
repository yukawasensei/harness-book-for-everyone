export { Workbench, type WorkbenchProps } from "./components/Workbench";
export { WorkbenchTabBar, stageNavigationStatus, type WorkbenchTabBarProps, type WorkbenchStageStatus } from "./components/WorkbenchTabBar";
export { ArtifactTree } from "./components/ArtifactTree";
export {
  useWorkbenchTabs, useWorkbenchContent, getWorkbenchContent, subscribeWorkbenchContent,
  useWorkbenchHeader, type WorkbenchHeaderApi, type WorkbenchTabsApi,
} from "./hooks/use-workbench-tabs";
export {
  buildTree,
  filterTree,
  viewingVersion,
  locationShort,
  type TreeNode,
  type ArtifactTreeContents,
} from "./lib/build-tree";
export {
  OVERVIEW_TAB_ID,
  BRIEF_TAB_ID,
  artifactTabId,
  openArtifactInState,
  openBriefInState,
  tabTitle,
  type ArtifactTab,
  type BriefTab,
  type OpenArtifactTabInput,
  type WorkbenchTab,
  type WorkbenchTabsState,
  type WorkbenchContent,
  type WorkbenchStage,
} from "./lib/tabs";
export { BRIEF_NODE_ID } from "./lib/build-tree";
export { RunRecordsPreview } from "./components/RunRecordsPreview";
export { storageKey } from "./lib/tab-storage";

export { usePanelMotion } from "./hooks/use-panel-motion";
