import { useEffect } from "react";
import type { Stage } from "../../../src/contracts/index.js";
import type { ServerConfig } from "../../../src/server/protocol.js";
import { ChatPane, useProjectWorkspace, type RevisionContext } from "@/features/chat";
import { InterruptedRunNotice, type ArtifactViewMode } from "@/features/artifacts";

export function ProjectWorkspace({
  id,
  threadId,
  config,
  onViewArtifact,
  onConnectionWarning,
  diagnosisRequest,
}: {
  id: string;
  threadId: string;
  config: ServerConfig;
  onConnectionWarning: (message: string | null) => void;
  diagnosisRequest: { context: RevisionContext; nonce: number } | null;
  onViewArtifact?: (stage: Stage, version: number, view?: ArtifactViewMode) => void;
}) {
  const w = useProjectWorkspace(id, config, threadId);
  useEffect(() => {
    onConnectionWarning(w.connection === "polling" ? "连接断开了，正在自动重连…" : null);
  }, [w.connection, onConnectionWarning]);
  useEffect(() => {
    for (const request of w.draftRequests) onViewArtifact?.(request.stage, request.version, request.view);
  }, [w.draftRequests, onViewArtifact]);
  return (
    <div className="flex h-full min-h-0 flex-col">
      {w.project && <div className="px-4 pt-2"><InterruptedRunNotice run={w.project.last_run} /></div>}
      <div className="min-h-0 flex-1">
        <ChatPane
          items={w.items}
          threadId={threadId}
          project={w.project}
          loading={w.loading}
          sending={w.sending}
          running={w.running}
          placeholder={w.placeholder}
          modelLabel={config.model}
          diagnosisRequest={diagnosisRequest}
          errorMessage={w.error}
          liveRows={w.liveRows}
          onSend={w.send}
          onAbort={w.abort}
          onAdopt={w.adopt}
          onDiscard={w.discard}
          onRequestChanges={w.requestChanges}
          onSelectDirection={w.selectDirection}
          onViewArtifact={onViewArtifact}
        />
      </div>
    </div>
  );
}
