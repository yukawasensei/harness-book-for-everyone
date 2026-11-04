import type { Stage } from "../../../../../src/contracts/index.js";
import { STAGES } from "../../../../../src/contracts/index.js";
import { stageNames, type ArtifactViewMode } from "@/features/artifacts";

export const OVERVIEW_TAB_ID = "overview" as const;

export type ArtifactTab = {
  id: string;
  kind: "artifact";
  stage: Stage;
  /** null = 当前采用或最新待审（由预览层解析） */
  version: number | null;
  anchor: string | null;
  /** 打开时请求的初始视图；不写入 localStorage */
  view?: ArtifactViewMode;
  /** 每次带 view 打开时递增，供内容头应用初始视图 */
  viewEpoch?: number;
};

export type OverviewTab = { id: typeof OVERVIEW_TAB_ID; kind: "overview" };

export type WorkbenchTab = OverviewTab | ArtifactTab;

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
  activeId: string;
};

const storagePrefix = "reelloom.workbench.tabs";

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

export function storageKey(projectId: string): string {
  return `${storagePrefix}.${projectId}`;
}

export function tabTitle(tab: WorkbenchTab): string {
  if (tab.kind === "overview") return "总览";
  const name = stageNames[tab.stage];
  if (tab.anchor) return `${tab.anchor} · ${name}`;
  if (tab.version !== null) return `${name} v${tab.version}`;
  return name;
}

function isStage(value: unknown): value is Stage {
  return typeof value === "string" && (STAGES as readonly string[]).includes(value);
}

export function parsePersisted(raw: string | null): WorkbenchTabsState | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const data = parsed as Partial<PersistedWorkbenchTabs>;
  if (!Array.isArray(data.openStages)) return null;

  const artifactTabs: ArtifactTab[] = [];
  for (const item of data.openStages) {
    if (!item || !isStage(item.stage)) continue;
    const version = typeof item.version === "number" ? item.version : null;
    const anchor = typeof item.anchor === "string" && item.anchor ? item.anchor : null;
    if (artifactTabs.some(tab => tab.stage === item.stage)) continue;
    artifactTabs.push(createArtifactTab(item.stage, version, anchor));
  }

  const tabs: WorkbenchTab[] = [overviewTab(), ...artifactTabs];
  const activeId = typeof data.activeId === "string" && tabs.some(tab => tab.id === data.activeId)
    ? data.activeId
    : OVERVIEW_TAB_ID;
  return { tabs, activeId };
}

export function serializeTabs(state: WorkbenchTabsState): PersistedWorkbenchTabs {
  return {
    openStages: state.tabs
      .filter((tab): tab is ArtifactTab => tab.kind === "artifact")
      .map(tab => ({ stage: tab.stage, version: tab.version, anchor: tab.anchor })),
    activeId: state.activeId,
  };
}

export function loadTabs(projectId: string): WorkbenchTabsState {
  if (!projectId || typeof window === "undefined") return defaultTabsState();
  try {
    return parsePersisted(window.localStorage.getItem(storageKey(projectId))) ?? defaultTabsState();
  } catch {
    return defaultTabsState();
  }
}

export function saveTabs(projectId: string, state: WorkbenchTabsState): void {
  if (!projectId || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(projectId), JSON.stringify(serializeTabs(state)));
  } catch {
    /* 隐私模式或配额满时忽略 */
  }
}

export function openArtifactInState(
  state: WorkbenchTabsState,
  input: OpenArtifactTabInput,
): WorkbenchTabsState {
  const version = input.version === undefined ? null : input.version;
  const anchor = input.anchor ?? null;
  const id = artifactTabId(input.stage);
  const existing = state.tabs.find((tab): tab is ArtifactTab => tab.kind === "artifact" && tab.stage === input.stage);
  const nextEpoch = input.view === undefined
    ? undefined
    : (existing?.viewEpoch ?? 0) + 1;
  if (existing) {
    return {
      tabs: state.tabs.map(tab => {
        if (tab.kind !== "artifact" || tab.id !== id) return tab;
        return {
          ...tab,
          version: input.version === undefined ? tab.version : version,
          anchor: input.anchor === undefined ? tab.anchor : anchor,
          ...(input.view === undefined
            ? {}
            : { view: input.view, viewEpoch: nextEpoch }),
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
      input.view,
      input.view === undefined ? undefined : 1,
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
