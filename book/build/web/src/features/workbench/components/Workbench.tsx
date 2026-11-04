import { useEffect } from "react";
import type { ServerConfig } from "../../../../../src/server/protocol.js";
import { ArtifactPanel, useProjectArtifacts } from "@/features/artifacts";
import { useWorkbenchTabs } from "../hooks/use-workbench-tabs";
import type { OpenArtifactTabInput } from "../lib/tabs";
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

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden" aria-label="工作台">
      <WorkbenchTabBar
        tabs={tabs.tabs}
        activeId={tabs.activeId}
        onFocus={tabs.focusTab}
        onClose={tabs.closeTab}
      />
      <div className="min-h-0 flex-1 overflow-hidden">
        {activeTab.kind === "overview" ? (
          <OverviewTab
            project={a.project}
            runnableStages={config.runnable_stages}
            onOpenStage={stage => openArtifactTab({ stage })}
          />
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
          />
        )}
      </div>
    </div>
  );
}
