import { useCallback, useEffect, useState } from "react";
import type { Stage } from "../../../../../src/contracts/index.js";
import {
  BRIEF_TAB_ID,
  closeTabInState,
  defaultTabsState,
  openArtifactInState,
  openBriefInState,
  openRunRecordInState,
  OVERVIEW_TAB_ID,
  type OpenArtifactTabInput,
  type WorkbenchTab,
  type WorkbenchTabsState,
} from "../lib/tabs";

import { loadTabs, saveTabs } from "../lib/tab-storage";

/** 右栏工作台标签：按项目持久化；总览固定不可关。 */
export function useWorkbenchTabs(projectId: string) {
  const [state, setState] = useState<WorkbenchTabsState>(() => loadTabs(projectId));

  useEffect(() => {
    setState(loadTabs(projectId));
  }, [projectId]);

  useEffect(() => {
    saveTabs(projectId, state);
  }, [projectId, state]);

  const openArtifactTab = useCallback((input: OpenArtifactTabInput) => {
    setState(current => openArtifactInState(current, input));
  }, []);

  const openRunRecordTab = useCallback((recordId: string) => {
    setState(current => openRunRecordInState(current, recordId));
  }, []);

  const openBriefTab = useCallback((version: number | null = null) => {
    setState(current => openBriefInState(current, version));
  }, []);

  const closeTab = useCallback((tabId: string) => {
    setState(current => closeTabInState(current, tabId));
  }, []);

  const focusTab = useCallback((tabId: string) => {
    setState(current => current.tabs.some(tab => tab.id === tabId)
      ? { ...current, activeId: tabId }
      : current);
  }, []);

  const focusOverview = useCallback(() => {
    setState(current => ({ ...current, activeId: OVERVIEW_TAB_ID }));
  }, []);

  const setActiveArtifactMeta = useCallback((
    stage: Stage,
    patch: { version?: number | null; anchor?: string | null },
  ) => {
    setState(current => ({
      ...current,
      tabs: current.tabs.map(tab => {
        if (tab.kind !== "artifact" || tab.stage !== stage) return tab;
        return {
          ...tab,
          version: patch.version === undefined ? tab.version : patch.version,
          anchor: patch.anchor === undefined ? tab.anchor : patch.anchor,
        };
      }),
    }));
  }, []);

  const setActiveBriefMeta = useCallback((patch: { version?: number | null }) => {
    setState(current => ({
      ...current,
      tabs: current.tabs.map(tab => {
        if (tab.kind !== "brief" || tab.id !== BRIEF_TAB_ID) return tab;
        return {
          ...tab,
          version: patch.version === undefined ? tab.version : patch.version,
        };
      }),
    }));
  }, []);

  const activeTab: WorkbenchTab = state.tabs.find(tab => tab.id === state.activeId)
    ?? state.tabs[0]
    ?? { id: OVERVIEW_TAB_ID, kind: "overview" };

  return {
    tabs: state.tabs,
    activeId: state.activeId,
    activeTab,
    openArtifactTab,
    openRunRecordTab,
    openBriefTab,
    closeTab,
    focusTab,
    focusOverview,
    setActiveArtifactMeta,
    setActiveBriefMeta,
    reset: () => setState(defaultTabsState()),
  };
}

export type WorkbenchTabsApi = ReturnType<typeof useWorkbenchTabs>;
