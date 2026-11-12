import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, FolderTree } from "lucide-react";
import type { ServerConfig } from "@server/protocol";
import type { Stage } from "../../../../../src/contracts/index.js";
import { BriefTab } from "@/features/brief";
import { RunRecordTab } from "@/features/runs";
import { ArtifactPanel, useProjectArtifacts } from "@/features/artifacts";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  useWorkbenchTabs, usePublishWorkbenchContent, WorkbenchHeaderContext, type WorkbenchHeaderApi,
} from "../hooks/use-workbench-tabs";
import { useArtifactTreePanel } from "../hooks/use-artifact-tree-panel";
import type { OpenArtifactTabInput, WorkbenchContent } from "../lib/tabs";
import { viewingVersion } from "../lib/build-tree";
import { ArtifactTree } from "./ArtifactTree";
import { WorkbenchTabBar } from "./WorkbenchTabBar";

export type WorkbenchProps = {
  id: string;
  config: ServerConfig;
  openRequest?: (OpenArtifactTabInput & { nonce: number }) | null;
  briefOpenRequest?: { nonce: number } | null;
  runRecordOpenRequest?: { recordId: string; nonce: number } | null;
  /** null while a run record is visible; do not target a hidden draft. */
  onContentChange?: (content: WorkbenchContent | null) => void;
  onOpenRunChecks?: (target: { projectId: string; stage: Stage; version: number | null }) => void;
  renderStageMeta?: (header: WorkbenchHeaderApi) => ReactNode;
  renderActions?: (header: WorkbenchHeaderApi) => ReactNode;
  renderMoreActions?: (header: WorkbenchHeaderApi) => ReactNode;
};

export function Workbench(props: WorkbenchProps) {
  // Project-local effects and pending requests never carry over to another project.
  return <ProjectWorkbench key={props.id} {...props} />;
}
function ProjectWorkbench({
  id, config, openRequest, briefOpenRequest, runRecordOpenRequest, onContentChange,
  renderStageMeta, renderActions, renderMoreActions, onOpenRunChecks,
}: WorkbenchProps) {
  const tabs = useWorkbenchTabs(id);
  const { activeTab, selectedTab, openArtifactTab, openBriefTab, openRunRecord, initializeProject } = tabs;
  const stage = selectedTab.kind === "artifact" ? selectedTab.stage : "story";
  const a = useProjectArtifacts(id, config, stage);
  const version = selectedTab.kind === "artifact"
    ? selectedTab.version ?? viewingVersion(a.project?.stages[stage]) : null;
  const { treeSheetOpen, setTreeOpen } = useArtifactTreePanel();
  const [versionSlot, setVersionSlot] = useState<HTMLDivElement | null>(null);
  const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null);
  const [moreActionsSlot, setMoreActionsSlot] = useState<HTMLDivElement | null>(null);
  const content = useMemo<WorkbenchContent | null>(() => {
    if (activeTab.kind === "run-record") return null;
    if (selectedTab.kind === "brief") return {
      kind: "brief", stage: "brief", version: selectedTab.version ?? a.project?.brief?.current_version ?? null,
      anchor: null, view: "preview",
    };
    if (selectedTab.kind !== "artifact") return null;
    return { kind: "stage", stage, version, anchor: selectedTab.anchor, view: selectedTab.view ?? "preview" };
  }, [activeTab.kind, selectedTab, a.project?.brief?.current_version, stage, version]);
  usePublishWorkbenchContent(id, content);
  useEffect(() => { onContentChange?.(content); }, [onContentChange, content]);
  useEffect(() => { if (a.project) initializeProject(a.project); }, [a.project, initializeProject]);
  const applied = useRef<{ artifact?: number; brief?: number; run?: number }>({});
  useEffect(() => {
    if (!openRequest || applied.current.artifact === openRequest.nonce) return;
    applied.current.artifact = openRequest.nonce;
    openArtifactTab(openRequest);
  }, [openRequest, openArtifactTab]);
  useEffect(() => {
    if (!briefOpenRequest || applied.current.brief === briefOpenRequest.nonce) return;
    applied.current.brief = briefOpenRequest.nonce;
    openBriefTab(null);
  }, [briefOpenRequest, openBriefTab]);
  useEffect(() => {
    if (!runRecordOpenRequest || applied.current.run === runRecordOpenRequest.nonce) return;
    applied.current.run = runRecordOpenRequest.nonce;
    openRunRecord(runRecordOpenRequest.recordId);
  }, [runRecordOpenRequest, openRunRecord]);

  const header: WorkbenchHeaderApi = {
    content, project: a.project, versionSlot, actionsSlot, moreActionsSlot,
    status: !content ? null : content.kind === "brief" ? (content.version === null ? "ready" : "adopted")
      : version === null ? a.project?.stages[stage].status ?? null
        : a.project?.stages[stage].reviews?.[version]?.status
          ?? (a.project?.stages[stage].adopted_version === version ? "adopted" : "pending"),
    onVersionChange: next => selectedTab.kind === "brief"
      ? tabs.setActiveBriefMeta({ version: next }) : tabs.setActiveArtifactMeta(stage, { version: next }),
    onViewChange: view => tabs.setActiveArtifactMeta(stage, { view }),
    onOpenRunRecord: openRunRecord, onReturn: tabs.returnToStage,
  };
  return (
    <WorkbenchHeaderContext.Provider value={header}>
      <Sheet open={treeSheetOpen} onOpenChange={setTreeOpen}>
        <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden" aria-label="工作台">
          <WorkbenchTabBar activeId={tabs.activeId} project={a.project} onFocus={tabs.focusTab}
            versionSlotRef={setVersionSlot} actionsSlotRef={setActionsSlot} moreActionsSlotRef={setMoreActionsSlot}
            activeMeta={renderStageMeta?.(header)} actions={renderActions?.(header)} moreActions={renderMoreActions?.(header)}
            treeAction={
              <Tooltip>
                <TooltipTrigger asChild>
                  <SheetTrigger asChild>
                    <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" aria-label="文件树">
                      <FolderTree className="size-3.5" />
                    </Button>
                  </SheetTrigger>
                </TooltipTrigger>
                <TooltipContent>文件树</TooltipContent>
              </Tooltip>
            } />
          <div className="min-h-0 min-w-0 flex-1 overflow-hidden" aria-label="工作台内容">
            {activeTab.kind === "run-record" ? (
              <div className="flex h-full min-h-0 flex-col">
                <div className="flex shrink-0 items-center border-b border-border/70 px-2 py-1">
                  <Button variant="ghost" size="sm" onClick={tabs.returnToStage} aria-label="返回阶段">
                    <ArrowLeft className="size-3.5" />返回
                  </Button>
                </div>
                <div className="min-h-0 flex-1"><RunRecordTab key={activeTab.recordId} projectId={id} recordId={activeTab.recordId} /></div>
              </div>
            ) : selectedTab.kind === "brief" ? (
              <BriefTab projectId={id} project={a.project} version={selectedTab.version}
                runnableStages={config.runnable_stages}
                onVersionChange={next => tabs.setActiveBriefMeta({ version: next })}
                onOpenStage={stage => openArtifactTab({ stage })} />
            ) : selectedTab.kind === "artifact" ? (
              <ArtifactPanel key={stage} id={id} project={a.project} config={config} stage={stage} version={version}
                onVersionChange={version => tabs.setActiveArtifactMeta(stage, { version })}
                rows={a.rows} runningBusy={a.runningBusy} submitting={a.submitting} error={a.error} demo={a.demo}
                onAction={a.action} onExecuteRun={a.executeRun} anchor={selectedTab.anchor}
                onViewChange={header.onViewChange}
                onOpenRunChecks={onOpenRunChecks ? () => onOpenRunChecks({ projectId: id, stage, version }) : undefined}
                initialView={selectedTab.view ?? "preview"} viewEpoch={selectedTab.viewEpoch ?? 0} />
            ) : null}
          </div>
        </div>
        <SheetContent side="right" aria-describedby={undefined} className="flex w-[min(20rem,90vw)] flex-col gap-0 p-0">
          <SheetHeader className="border-b px-4 py-3"><SheetTitle className="text-sm">产物文件树</SheetTitle></SheetHeader>
          <div className="min-h-0 flex-1 overflow-hidden">
            <ArtifactTree key={id} projectId={id} project={a.project} activeTab={activeTab}
              onOpen={input => { openArtifactTab(input); setTreeOpen(false); }}
              onOpenRun={recordId => { openRunRecord(recordId); setTreeOpen(false); }}
              onOpenBrief={() => { openBriefTab(); setTreeOpen(false); }} />
          </div>
        </SheetContent>
      </Sheet>
    </WorkbenchHeaderContext.Provider>
  );
}
