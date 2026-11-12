import { STAGES, type Stage } from "@contracts";
import type { ProjectDetail } from "@server/protocol";
import { stageNames } from "../../artifacts/lib/presentation.js";
import type { ArtifactViewMode } from "../../artifacts/components/ArtifactTabHeader";

/** Legacy identifiers remain available to existing offline previews. */
export const OVERVIEW_TAB_ID = "overview" as const;
export const BRIEF_TAB_ID = "brief" as const;
export type WorkbenchStage = "brief" | Stage;
export type WorkbenchContent = {
  version: number | null;
  anchor: string | null;
  view: ArtifactViewMode;
} & ({ kind: "brief"; stage: "brief" } | { kind: "stage"; stage: Stage });
export type ArtifactTab = {
  id: string;
  kind: "artifact";
  stage: Stage;
  version: number | null;
  anchor: string | null;
  view?: ArtifactViewMode;
  viewEpoch?: number;
};
export type OverviewTab = { id: typeof OVERVIEW_TAB_ID; kind: "overview" };
export type RunRecordTab = { id: string; kind: "run-record"; recordId: string };
export type BriefTab = { id: typeof BRIEF_TAB_ID; kind: "brief"; version: number | null };
export type WorkbenchTab = OverviewTab | ArtifactTab | RunRecordTab | BriefTab;
export type WorkbenchTabsState = {
  /** Fixed five stages; run records are temporary content, never navigation tabs. */
  tabs: WorkbenchTab[];
  activeId: string;
  recordId?: string;
};
export type OpenArtifactTabInput = {
  stage: Stage;
  version?: number | null;
  anchor?: string | null;
  view?: ArtifactViewMode;
};
export type PersistedWorkbenchTabs = {
  formatVersion: 2;
  openStages: Array<{ stage: Stage; version: number | null; anchor: string | null; view: ArtifactViewMode }>;
  briefVersion: number | null;
  activeId: string;
};

export function artifactTabId(stage: Stage): string { return `artifact:${stage}`; }
export function runRecordTabId(recordId: string): string { return `run-record:${recordId}`; }
export function overviewTab(): OverviewTab { return { id: OVERVIEW_TAB_ID, kind: "overview" }; }
export function createBriefTab(version: number | null = null): BriefTab {
  return { id: BRIEF_TAB_ID, kind: "brief", version };
}
export function createArtifactTab(
  stage: Stage, version: number | null = null, anchor: string | null = null,
  view: ArtifactViewMode = "preview", viewEpoch = 0,
): ArtifactTab {
  return { id: artifactTabId(stage), kind: "artifact", stage, version, anchor, view, viewEpoch };
}

/** U05: first pending draft in dependency order, otherwise last stage with a draft. */
export function defaultTabsState(project: ProjectDetail | null = null): WorkbenchTabsState {
  const state: WorkbenchTabsState = {
    tabs: [createBriefTab(), ...STAGES.map(stage => createArtifactTab(stage))], activeId: BRIEF_TAB_ID,
  };
  if (!project) return state;
  for (const stage of STAGES) {
    const entry = project.stages[stage];
    const pending = [...entry.versions].reverse().find(version =>
      (entry.reviews?.[version]?.status ?? (entry.adopted_version === version ? "adopted" : "pending")) === "pending");
    if (pending !== undefined) return openArtifactInState(state, { stage, version: pending });
  }
  const last = [...STAGES].reverse().find(stage => project.stages[stage].versions.length);
  return last ? openArtifactInState(state, { stage: last }) : state;
}

export function tabTitle(tab: WorkbenchTab): string {
  if (tab.kind === "overview") return "总览";
  if (tab.kind === "brief") return tab.version != null ? `项目简报 v${tab.version}` : "项目简报";
  if (tab.kind === "run-record") return `运行记录 · ${tab.recordId}`;
  const name = stageNames[tab.stage];
  return tab.anchor ? `${tab.anchor} · ${name}` : tab.version !== null ? `${name} v${tab.version}` : name;
}

export function openBriefInState(state: WorkbenchTabsState, version?: number | null): WorkbenchTabsState {
  return {
    tabs: state.tabs.map(tab => tab.kind === "brief" && version !== undefined ? { ...tab, version } : tab),
    activeId: BRIEF_TAB_ID,
  };
}

export function openArtifactInState(state: WorkbenchTabsState, input: OpenArtifactTabInput): WorkbenchTabsState {
  const id = artifactTabId(input.stage);
  const view = input.view ?? (input.anchor ? "preview" : undefined);
  const epoch = Math.max(0, ...state.tabs.map(tab => tab.kind === "artifact" ? tab.viewEpoch ?? 0 : 0)) + 1;
  return {
    tabs: state.tabs.map(tab => tab.kind !== "artifact" || tab.id !== id ? tab : {
      ...tab,
      version: input.version === undefined ? tab.version : input.version,
      anchor: input.anchor === undefined ? tab.anchor : input.anchor,
      view: view ?? tab.view ?? "preview",
      // Reapply remembered view even when selecting a stage without an explicit view.
      viewEpoch: epoch,
    }),
    activeId: id,
  };
}

export function closeTabInState(state: WorkbenchTabsState, tabId: string): WorkbenchTabsState {
  if (state.recordId && tabId === runRecordTabId(state.recordId)) return { tabs: state.tabs, activeId: state.activeId };
  return state;
}

export function openRunRecordInState(state: WorkbenchTabsState, recordId: string): WorkbenchTabsState {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(recordId)) return state;
  return { ...state, recordId };
}

/** Small external store: subscribers receive resolved visible content, isolated by project. */
export function createWorkbenchContentStore() {
  const snapshots = new Map<string, WorkbenchContent>();
  const listeners = new Map<string, Set<() => void>>();
  return {
    getSnapshot: (projectId: string): WorkbenchContent | null => snapshots.get(projectId) ?? null,
    subscribe(projectId: string, listener: () => void) {
      const group = listeners.get(projectId) ?? new Set<() => void>();
      group.add(listener);
      listeners.set(projectId, group);
      return () => {
        group.delete(listener);
        if (!group.size) listeners.delete(projectId);
      };
    },
    publish(projectId: string, content: WorkbenchContent | null) {
      const previous = snapshots.get(projectId) ?? null;
      if (previous === content || (previous && content && previous.kind === content.kind &&
        previous.stage === content.stage && previous.version === content.version &&
        previous.anchor === content.anchor && previous.view === content.view)) return;
      if (content) snapshots.set(projectId, content);
      else snapshots.delete(projectId);
      listeners.get(projectId)?.forEach(listener => listener());
    },
  };
}
