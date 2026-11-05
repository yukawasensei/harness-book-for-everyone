import type { Stage } from "@contracts";
import { STAGES } from "@contracts";
import {
  createArtifactTab,
  createBriefTab,
  defaultTabsState,
  overviewTab,
  runRecordTabId,
  OVERVIEW_TAB_ID,
  type ArtifactTab,
  type BriefTab,
  type WorkbenchTab,
  type WorkbenchTabsState,
  type PersistedWorkbenchTabs,
} from "./tabs";

const storagePrefix = "reelloom.workbench.tabs";
export function storageKey(projectId: string): string { return `${storagePrefix}.${projectId}`; }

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

  const runs: WorkbenchTab[] = Array.isArray(data.openRuns) ? [...new Set(data.openRuns)]
    .filter((id): id is string => typeof id === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id))
    .map(recordId => ({ id: runRecordTabId(recordId), kind: "run-record", recordId })) : [];
  const briefTabs: BriefTab[] = data.openBrief
    ? [createBriefTab(typeof data.briefVersion === "number" ? data.briefVersion : null)]
    : [];
  const opened: WorkbenchTab[] = [...artifactTabs, ...runs, ...briefTabs];
  const order = Array.isArray(data.tabOrder) ? data.tabOrder : [];
  const ordered = [...new Set(order)].flatMap(id => opened.filter(tab => tab.id === id));
  const tabs: WorkbenchTab[] = [overviewTab(), ...ordered, ...opened.filter(tab => !ordered.includes(tab))];
  const activeId = typeof data.activeId === "string" && tabs.some(tab => tab.id === data.activeId)
    ? data.activeId
    : OVERVIEW_TAB_ID;
  return { tabs, activeId };
}

export function serializeTabs(state: WorkbenchTabsState): PersistedWorkbenchTabs {
  const brief = state.tabs.find((tab): tab is BriefTab => tab.kind === "brief");
  return {
    openStages: state.tabs
      .filter((tab): tab is ArtifactTab => tab.kind === "artifact")
      .map(tab => ({ stage: tab.stage, version: tab.version, anchor: tab.anchor })),
    openRuns: state.tabs.filter(tab => tab.kind === "run-record").map(tab => tab.recordId),
    ...(brief ? { openBrief: true, briefVersion: brief.version } : {}),
    tabOrder: state.tabs.map(tab => tab.id),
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

