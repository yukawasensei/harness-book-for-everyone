import type { Stage } from "../../../../../src/contracts/index.js";
import { stageNames, type ArtifactViewMode } from "@/features/artifacts";

export const OVERVIEW_TAB_ID = "overview" as const;

export type ArtifactTab = {
  id: string;
  kind: "artifact";
  stage: Stage;
  /** null = 当前采用或最新待审（由工作台按目标工序解析） */
  version: number | null;
  anchor: string | null;
  /** 打开时请求的初始视图；不写入 localStorage */
  view?: ArtifactViewMode;
  /** 每次带 view 打开时递增，供内容头应用初始视图 */
  viewEpoch?: number;
};

export type OverviewTab = { id: typeof OVERVIEW_TAB_ID; kind: "overview" };

export type RunRecordTab = { id: string; kind: "run-record"; recordId: string };
export type WorkbenchTab = OverviewTab | ArtifactTab | RunRecordTab;

export type WorkbenchTabsState = {
  tabs: WorkbenchTab[];
  activeId: string;
};

export type OpenArtifactTabInput = {
  stage: Stage;
  version?: number | null;
  anchor?: string | null;
  /** 可选：打开后切到预览 / 源文件 / 对比 */
  view?: ArtifactViewMode;
};

export type PersistedWorkbenchTabs = {
  openStages: Array<{ stage: Stage; version: number | null; anchor: string | null }>;
  openRuns?: string[];
  tabOrder?: string[];
  activeId: string;
};

export function artifactTabId(stage: Stage): string {
  return `artifact:${stage}`;
}

export function overviewTab(): OverviewTab {
  return { id: OVERVIEW_TAB_ID, kind: "overview" };
}

export function createArtifactTab(
  stage: Stage,
  version: number | null = null,
  anchor: string | null = null,
  view?: ArtifactViewMode,
  viewEpoch?: number,
): ArtifactTab {
  return {
    id: artifactTabId(stage),
    kind: "artifact",
    stage,
    version,
    anchor,
    ...(view === undefined ? {} : { view }),
    ...(viewEpoch === undefined ? {} : { viewEpoch }),
  };
}

export function defaultTabsState(): WorkbenchTabsState {
  return { tabs: [overviewTab()], activeId: OVERVIEW_TAB_ID };
}

export function tabTitle(tab: WorkbenchTab): string {
  if (tab.kind === "overview") return "总览";
  if (tab.kind === "run-record") return `运行记录 · ${tab.recordId}`;
  const name = stageNames[tab.stage];
  if (tab.anchor) return `${tab.anchor} · ${name}`;
  if (tab.version !== null) return `${name} v${tab.version}`;
  return name;
}

export function openArtifactInState(
  state: WorkbenchTabsState,
  input: OpenArtifactTabInput,
): WorkbenchTabsState {
  const version = input.version === undefined ? null : input.version;
  const anchor = input.anchor ?? null;
  const id = artifactTabId(input.stage);
  const existing = state.tabs.find((tab): tab is ArtifactTab => tab.kind === "artifact" && tab.stage === input.stage);
  const view = input.view ?? (anchor ? "preview" : undefined);
  const nextEpoch = view === undefined
    ? undefined
    : Math.max(0, ...state.tabs.map(tab => tab.kind === "artifact" ? tab.viewEpoch ?? 0 : 0)) + 1;
  if (existing) {
    return {
      tabs: state.tabs.map(tab => {
        if (tab.kind !== "artifact" || tab.id !== id) return tab;
        return {
          ...tab,
          version: input.version === undefined ? tab.version : version,
          anchor: input.anchor === undefined ? tab.anchor : anchor,
          ...(view === undefined
            ? {}
            : { view, viewEpoch: nextEpoch }),
        };
      }),
      activeId: id,
    };
  }
  return {
    tabs: [...state.tabs, createArtifactTab(
      input.stage,
      version,
      anchor,
      view,
      nextEpoch,
    )],
    activeId: id,
  };
}

export function closeTabInState(state: WorkbenchTabsState, tabId: string): WorkbenchTabsState {
  if (tabId === OVERVIEW_TAB_ID) return state;
  const index = state.tabs.findIndex(tab => tab.id === tabId);
  if (index < 0) return state;
  const tabs = state.tabs.filter(tab => tab.id !== tabId);
  if (state.activeId !== tabId) return { ...state, tabs };
  const fallback = tabs[Math.max(0, index - 1)] ?? overviewTab();
  return { tabs, activeId: fallback.id };
}

export function runRecordTabId(recordId: string): string { return `run-record:${recordId}`; }

export function openRunRecordInState(state: WorkbenchTabsState, recordId: string): WorkbenchTabsState {
  const id = runRecordTabId(recordId);
  const tab: RunRecordTab = { id, kind: "run-record", recordId };
  return { tabs: state.tabs.some(item => item.id === id) ? state.tabs : [...state.tabs, tab], activeId: id };
}
