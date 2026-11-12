import { STAGES, type Stage } from "@contracts";
import type { ProjectDetail } from "@server/protocol";
import {
  createArtifactTab, createBriefTab, defaultTabsState,
  type ArtifactTab, type WorkbenchTabsState, type PersistedWorkbenchTabs,
} from "./tabs";

export function storageKey(projectId: string): string { return `reelloom.workbench.tabs.${projectId}`; }
function isStage(value: unknown): value is Stage {
  return typeof value === "string" && (STAGES as readonly string[]).includes(value);
}
function versionNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : null;
}

export function parsePersisted(raw: string | null, project: ProjectDetail | null = null): WorkbenchTabsState | null {
  if (!raw) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!parsed || typeof parsed !== "object") return null;
  const data = parsed as Partial<PersistedWorkbenchTabs>;
  if (!Array.isArray(data.openStages)) return null;
  if (data.formatVersion !== 2) return defaultTabsState(project);
  const state = defaultTabsState();
  for (const stage of STAGES) {
    const item = data.openStages.find(item => item && isStage(item.stage) && item.stage === stage);
    if (!item) continue;
    const view = item.view === "source" || item.view === "compare" ? item.view : "preview";
    state.tabs[state.tabs.findIndex(tab => tab.kind === "artifact" && tab.stage === stage)] = createArtifactTab(
      stage, versionNumber(item.version), typeof item.anchor === "string" && item.anchor ? item.anchor : null, view,
    );
  }
  state.tabs[0] = createBriefTab(versionNumber(data.briefVersion));
  state.activeId = state.tabs.some(tab => tab.id === data.activeId) ? data.activeId! : defaultTabsState(project).activeId;
  return state;
}

export function serializeTabs(state: WorkbenchTabsState): PersistedWorkbenchTabs {
  const brief = state.tabs.find(tab => tab.kind === "brief");
  return {
    formatVersion: 2,
    openStages: state.tabs.filter((tab): tab is ArtifactTab => tab.kind === "artifact")
      .map(tab => ({ stage: tab.stage, version: tab.version, anchor: tab.anchor, view: tab.view ?? "preview" })),
    briefVersion: brief?.kind === "brief" ? brief.version : null,
    activeId: state.activeId,
  };
}
export function loadTabs(projectId: string, project: ProjectDetail | null = null): WorkbenchTabsState {
  if (!projectId || typeof window === "undefined") return defaultTabsState(project);
  try { return parsePersisted(window.localStorage.getItem(storageKey(projectId)), project) ?? defaultTabsState(project); }
  catch { return defaultTabsState(project); }
}
export function saveTabs(projectId: string, state: WorkbenchTabsState): void {
  if (!projectId || typeof window === "undefined") return;
  try { window.localStorage.setItem(storageKey(projectId), JSON.stringify(serializeTabs(state))); }
  catch { /* Storage denial must not block navigation. */ }
}
