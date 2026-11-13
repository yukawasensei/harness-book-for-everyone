import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Stage } from "@contracts";
import type { ProjectDetail } from "@server/protocol";
import type { StageStatus, ReviewStatus } from "../../../../../src/workflow/index.js";
import type { ArtifactViewMode } from "@/features/artifacts";
import {
  closeTabInState, createWorkbenchContentStore, defaultTabsState,
  openArtifactInState, openBriefInState, openRunRecordInState, runRecordTabId,
  type OpenArtifactTabInput, type WorkbenchContent, type WorkbenchTab, type WorkbenchTabsState,
} from "../lib/tabs";
import { loadTabs, saveTabs } from "../lib/tab-storage";

const contentStore = createWorkbenchContentStore();
export const getWorkbenchContent = contentStore.getSnapshot;
export const subscribeWorkbenchContent = contentStore.subscribe;
export function useWorkbenchContent(projectId: string): WorkbenchContent | null {
  const subscribe = useCallback((listener: () => void) => subscribeWorkbenchContent(projectId, listener), [projectId]);
  const snapshot = useCallback(() => getWorkbenchContent(projectId), [projectId]);
  return useSyncExternalStore(subscribe, snapshot, () => null);
}
export function usePublishWorkbenchContent(projectId: string, content: WorkbenchContent | null) {
  useEffect(() => { contentStore.publish(projectId, content); }, [projectId, content]);
  useEffect(() => () => contentStore.publish(projectId, null), [projectId]);
}

/** ArtifactPanel may portal its live controls into the one-line stage header. */
export type WorkbenchHeaderApi = {
  content: WorkbenchContent | null;
  project: ProjectDetail | null;
  status: StageStatus | ReviewStatus | null;
  versionSlot: HTMLDivElement | null;
  actionsSlot: HTMLDivElement | null;
  moreActionsSlot: HTMLDivElement | null;
  treeAction?: ReactNode;
  onVersionChange: (version: number | null) => void;
  onViewChange: (view: ArtifactViewMode) => void;
  onOpenRunRecord: (recordId: string) => void;
  onReturn: () => void;
};
export const WorkbenchHeaderContext = createContext<WorkbenchHeaderApi | null>(null);
export function useWorkbenchHeader() { return useContext(WorkbenchHeaderContext); }

/** Per-project fixed stages; defer migration until the actual project snapshot arrives. */
export function useWorkbenchTabs(projectId: string) {
  const [session, setSession] = useState(() => ({
    projectId, state: loadTabs(projectId), initialized: false, touched: false,
  }));
  useEffect(() => {
    setSession(current => current.projectId === projectId ? current : {
      projectId, state: loadTabs(projectId), initialized: false, touched: false,
    });
  }, [projectId]);
  useEffect(() => {
    if (session.projectId === projectId && session.initialized) saveTabs(projectId, session.state);
  }, [projectId, session]);

  const update = useCallback((change: (state: WorkbenchTabsState) => WorkbenchTabsState) => {
    setSession(current => {
      if (current.projectId !== projectId) return current;
      const state = change(current.state);
      return state === current.state ? current : { ...current, state, touched: true };
    });
  }, [projectId]);
  const initializeProject = useCallback((project: ProjectDetail) => {
    if (project.id !== projectId) return;
    setSession(current => current.projectId !== projectId || current.initialized ? current : {
      ...current, initialized: true, state: current.touched ? current.state : loadTabs(projectId, project),
    });
  }, [projectId]);
  const openArtifactTab = useCallback((input: OpenArtifactTabInput) => {
    update(current => openArtifactInState(current, input));
  }, [update]);
  const openBriefTab = useCallback((version?: number | null) => {
    update(current => openBriefInState(current, version));
  }, [update]);
  const openRunRecordTab = useCallback((recordId: string) => {
    update(current => openRunRecordInState(current, recordId));
  }, [update]);
  const returnToStage = useCallback(() => {
    update(current => current.recordId ? { tabs: current.tabs, activeId: current.activeId } : current);
  }, [update]);
  const closeTab = useCallback((tabId: string) => {
    update(current => closeTabInState(current, tabId));
  }, [update]);
  const focusTab = useCallback((tabId: string) => {
    update(current => {
      const tab = current.tabs.find(tab => tab.id === tabId);
      if (tab?.kind === "artifact") return openArtifactInState(current, { stage: tab.stage });
      return tab?.kind === "brief" ? openBriefInState(current) : current;
    });
  }, [update]);
  const setActiveArtifactMeta = useCallback((stage: Stage, patch: {
    version?: number | null; anchor?: string | null; view?: ArtifactViewMode;
  }) => {
    update(current => {
      const selected = current.tabs.find(tab => tab.kind === "artifact" && tab.stage === stage);
      if (selected?.kind !== "artifact") return current;
      const next = { ...selected, ...patch };
      if (next.version === selected.version && next.anchor === selected.anchor && next.view === selected.view) return current;
      return { ...current, tabs: current.tabs.map(tab => tab === selected ? next : tab) };
    });
  }, [update]);
  const setActiveBriefMeta = useCallback((patch: { version?: number | null }) => {
    update(current => ({ ...current, tabs: current.tabs.map(tab => tab.kind === "brief" ? { ...tab, ...patch } : tab) }));
  }, [update]);
  const state = session.projectId === projectId ? session.state : loadTabs(projectId);
  const selectedTab = state.tabs.find(tab => tab.id === state.activeId) ?? state.tabs[0];
  const activeTab: WorkbenchTab = state.recordId
    ? { id: runRecordTabId(state.recordId), kind: "run-record", recordId: state.recordId }
    : selectedTab;
  return {
    tabs: state.tabs, activeId: state.activeId, activeTab, selectedTab, initializeProject,
    openArtifactTab, openBriefTab, openRunRecordTab, openRunRecord: openRunRecordTab,
    returnToStage, closeTab, focusTab, setActiveArtifactMeta, setActiveBriefMeta,
    reset: () => update(() => defaultTabsState()),
  };
}
export type WorkbenchTabsApi = ReturnType<typeof useWorkbenchTabs>;
