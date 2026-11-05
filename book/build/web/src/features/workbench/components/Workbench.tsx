import { useEffect, useState } from "react";
import type { ServerConfig } from "../../../../../src/server/protocol.js";
import { BriefTab } from "@/features/brief";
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
import { viewingVersion } from "../lib/build-tree";
import { ArtifactTree } from "./ArtifactTree";
import { OverviewTab } from "./OverviewTab";
import { WorkbenchTabBar } from "./WorkbenchTabBar";

export function Workbench({
  id,
  config,
  openRequest,
  briefOpenRequest,
}: {
  id: string;
  config: ServerConfig;
  /** 对话区「查看并审阅」等外部打开请求；nonce 变化即执行。 */
  openRequest?: (OpenArtifactTabInput & { nonce: number }) | null;
  /** 空状态「先填写项目简报」等外部打开请求；nonce 变化即执行。 */
  briefOpenRequest?: { nonce: number } | null;
}) {
  const tabs = useWorkbenchTabs(id);
  const { openArtifactTab, openBriefTab, setActiveArtifactMeta, setActiveBriefMeta, activeTab } = tabs;
  const stage = activeTab.kind === "artifact" ? activeTab.stage : "story";
  const a = useProjectArtifacts(id, config, stage);
  const version = activeTab.kind === "artifact"
    ? activeTab.version ?? viewingVersion(a.project?.stages[stage])
    : null;
  const treeRef = usePanelRef();
  /** 首次默认收起；用户展开后由面板状态记住，不另加持久化。 */
  const [treeCollapsed, setTreeCollapsed] = useState(true);

  useEffect(() => {
    if (!openRequest) return;
    openArtifactTab(openRequest);
  }, [openRequest, openArtifactTab]);

  useEffect(() => {
    if (!briefOpenRequest) return;
    openBriefTab(null);
  }, [briefOpenRequest, openBriefTab]);

  function setTreeOpen(open: boolean) {
    const panel = treeRef.current;
    if (!panel) {
      setTreeCollapsed(!open);
      return;
    }
    if (open) {
      panel.expand();
      // 首次从收起展开时还没有「上次宽度」，补到可读默认宽
      if (panel.getSize().inPixels < 240) panel.resize(240);
    } else {
      panel.collapse();
    }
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
          ) : activeTab.kind === "brief" ? (
            <BriefTab
              projectId={id}
              project={a.project}
              version={activeTab.version}
              runnableStages={config.runnable_stages}
              onVersionChange={next => setActiveBriefMeta({ version: next })}
              onOpenStage={stage => openArtifactTab({ stage })}
            />
          ) : activeTab.kind === "run-record" ? (
            <RunRecordTab projectId={id} recordId={activeTab.recordId} />
          ) : (
            <ArtifactPanel
              id={id}
              project={a.project}
              config={config}
              stage={stage}
              version={version}
              onVersionChange={version => {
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
          defaultSize={40}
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
            onOpenBrief={() => openBriefTab(null)}
          />
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
