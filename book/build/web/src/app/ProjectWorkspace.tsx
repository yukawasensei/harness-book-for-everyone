import { useEffect } from "react";
import type { ServerConfig } from "@server/protocol";
import {
  ChatPane,
  useProjectFileList,
  useProjectWorkspace,
  useSkills,
  type OpenFileTabRequest,
} from "@/features/chat";

export function ProjectWorkspace({
  id,
  config,
  onOpenFileTab,
  onConnectionWarning,
}: {
  id: string;
  config: ServerConfig;
  onOpenFileTab?: (request: OpenFileTabRequest) => void;
  onConnectionWarning: (message: string | null) => void;
}) {
  const workspace = useProjectWorkspace(id);
  const skillsQuery = useSkills();
  const filesQuery = useProjectFileList(id);

  useEffect(() => {
    onConnectionWarning(
      workspace.connection === "reconnecting" ? "连接断开了，正在自动重连…" : null,
    );
  }, [workspace.connection, onConnectionWarning]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1">
        <ChatPane
          projectId={id}
          entries={workspace.entries}
          pendingCard={workspace.pendingCard}
          loading={workspace.loading}
          sending={workspace.sending}
          running={workspace.running}
          stopping={workspace.stopping}
          cardBusy={workspace.cardBusy}
          deliveryConflict={workspace.deliveryConflict}
          skills={skillsQuery.data?.skills}
          files={filesQuery.data?.entries}
          modelLabel={config.model}
          errorMessage={workspace.error}
          onSend={workspace.send}
          onAbort={() => { void workspace.abort(); }}
          onAnswerQuestion={workspace.answerQuestion}
          onAdoptDelivery={workspace.adoptDelivery}
          onCancelDeliveryConflict={workspace.cancelDeliveryConflict}
          onRequestDeliveryChanges={workspace.requestDeliveryChanges}
          onOpenFileTab={onOpenFileTab}
        />
      </div>
    </div>
  );
}
