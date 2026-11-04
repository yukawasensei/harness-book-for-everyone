import { useEffect, useState } from "react";
import type { ServerConfig } from "../../../../../src/server/protocol.js";
import { RunRecordTab } from "@/features/runs";
import { ArtifactPanel, useProjectArtifacts } from "@/features/artifacts";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  usePanelRef,
} from "@/components/ui/resizable";
import { useWorkbenchTabs } from "../hooks/use-workbench-tabs";
import type { OpenArtifactTabInput } from "../lib/tabs";
import { ArtifactTree } from "./ArtifactTree";
import { OverviewTab } from "./OverviewTab";
import { WorkbenchTabBar } from "./WorkbenchTabBar";

export function Workbench({
  id,
  config,
  openRequest,
}: {
  id: string;
  config: ServerConfig;
  /** 对话区「查看并审阅」等外部打开请求；nonce 变化即执行。 */
  openRequest?: (OpenArtifactTabInput & { nonce: number }) | null;
}) {
  const a = useProjectArtifacts(id, config);
  const tabs = useWorkbenchTabs(id);
  const treeRef = usePanelRef();
  const [treeCollapsed, setTreeCollapsed] = useState(false);
  const { setStage, setVersion } = a;
  const { openArtifactTab, setActiveArtifactMeta, activeTab } = tabs;

  useEffect(() => {
    if (!openRequest) return;
    openArtifactTab(openRequest);
  }, [openRequest, openArtifactTab]);

  useEffect(() => {
    if (activeTab.kind !== "artifact") return;
    setStage(activeTab.stage);
    if (activeTab.version !== null) setVersion(activeTab.version);
  }, [activeTab, setStage, setVersion]);

  function setTreeOpen(open: boolean) {
    const panel = treeRef.current;
    if (!panel) {
      setTreeCollapsed(!open);
      return;
    }
    if (open) panel.expand();
    else panel.collapse();
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden" aria-label="工作台">
      <WorkbenchTabBar
        tabs={tabs.tabs}
        activeId={tabs.activeId}
        onFocus={tabs.focusTab}
        onClose={tabs.closeTab}
      />
      <ResizablePanelGroup
        id="workbench-split"
        orientation="horizontal"
        className="min-h-0 flex-1"
      >
        <ResizablePanel id="workbench-content" minSize={240} className="min-h-0">
          {activeTab.kind === "overview" ? (
            <OverviewTab
              project={a.project}
              runnableStages={config.runnable_stages}
              onOpenStage={stage => openArtifactTab({ stage })}
            />
          ) : activeTab.kind === "run-record" ? (
            <RunRecordTab projectId={id} recordId={activeTab.recordId} />
          ) : (
            <ArtifactPanel
              id={id}
              project={a.project}
              config={config}
              stage={a.stage}
              version={a.version}
              onVersionChange={version => {
                setVersion(version);
                setActiveArtifactMeta(activeTab.stage, { version });
              }}
              rows={a.rows}
              runningBusy={a.runningBusy}
              submitting={a.submitting}
              error={a.error}
              demo={a.demo}
              onAction={a.action}
              onExecuteRun={a.executeRun}
              anchor={activeTab.anchor}
              initialView={activeTab.view ?? null}
              viewEpoch={activeTab.viewEpoch}
            />
          )}
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel
          id="workbench-tree"
          panelRef={treeRef}
          collapsible
          collapsedSize={40}
          defaultSize={240}
          minSize={160}
          className="bg-background"
          onResize={() => setTreeCollapsed(treeRef.current?.isCollapsed() ?? false)}
        >
          <ArtifactTree
            projectId={id}
            project={a.project}
            activeTab={activeTab}
            collapsed={treeCollapsed}
            onCollapsedChange={collapsed => setTreeOpen(!collapsed)}
            onOpen={openArtifactTab}
            onOpenRun={tabs.openRunRecordTab}
          />
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
