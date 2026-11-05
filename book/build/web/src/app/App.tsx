import { RatingPage } from "@/features/rating";
import { useCallback, useEffect, useState } from "react";
import type { Stage } from "../../../src/contracts/index.js";
import type { ServerConfig } from "../../../src/server/protocol.js";
import { Alert } from "@/components/ui/alert";
import { AppShell } from "./AppShell";
import { DesignPreview } from "./DesignPreview";
import { StudioHeader } from "./StudioHeader";
import { SessionList, SessionTreePreview, useStudioSession } from "@/features/sessions";
import { ChatPane, EmptyState, useProjectWorkspace } from "@/features/chat";
import { InterruptedRunNotice, readerMessage, type ArtifactViewMode } from "@/features/artifacts";
import { Workbench, type OpenArtifactTabInput } from "@/features/workbench";
import { TokenGate } from "@/features/auth";

const errorText = (err: unknown) => err instanceof Error ? readerMessage(err.message) : "创建任务失败";

function showDesign(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).has("design") || window.location.hash === "#/design";
}

export function App() {
  if (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("rate")) return <RatingPage />;
  if (showDesign()) return <><DesignPreview /><SessionTreePreview /></>;
  return <StudioApp />;
}

function StudioApp() {
  const s = useStudioSession();
  const [artifactsOpen, setArtifactsOpen] = useState(false);
  const [openRequest, setOpenRequest] = useState<(OpenArtifactTabInput & { nonce: number }) | null>(null);
  const [briefOpenRequest, setBriefOpenRequest] = useState<{ nonce: number } | null>(null);
  const [createError, setCreateError] = useState("");

  useEffect(() => {
    setOpenRequest(null);
  }, [s.id]);

  const handleViewArtifact = useCallback((stage: Stage, version: number, view?: ArtifactViewMode) => {
    setOpenRequest(current => ({
      stage,
      version,
      anchor: null,
      ...(view === undefined ? {} : { view }),
      nonce: (current?.nonce ?? 0) + 1,
    }));
    setArtifactsOpen(true);
  }, []);

  async function handleOpenBrief() {
    setCreateError("");
    try {
      await s.create();
      setBriefOpenRequest(current => ({ nonce: (current?.nonce ?? 0) + 1 }));
      setArtifactsOpen(true);
    } catch (err) {
      setCreateError(errorText(err));
    }
  }

  const hasProject = Boolean(s.id && s.config);
  const selected = s.projects.find(project => project.id === s.id);
  const modeLabel = s.config?.mode === "demo"
    ? "离线演示 · 假模型 / 不发网络请求"
    : s.authRequired ? "托管工作区 · 使用令牌连接" : "本地工作区 · 点击运行后请求模型";

  return (
    <AppShell
      hasProject={hasProject}
      artifactsOpen={artifactsOpen}
      onArtifactsOpenChange={setArtifactsOpen}
      header={
        <StudioHeader
          projectTitle={selected?.title || undefined}
          runningStage={selected?.running?.stage}
          modeLabel={modeLabel}
        />
      }
      left={
        <div className="flex h-full min-h-0 flex-col">
          {s.authRequired && (
            <TokenGate userId={s.config?.user_id} error={s.error} onConnected={s.reconnect} />
          )}
          {s.error && !s.authRequired && <p className="text-destructive px-3 py-2 text-sm" role="alert">{s.error}</p>}
          <SessionList
            projects={s.projects}
            selectedId={s.id}
            selectedThreadId={s.threadId}
            {...s.threads}
            onSelectThread={s.selectThread}
            creating={s.creating}
            onSelect={s.setId}
            onCreate={() => { setCreateError(""); s.setId(""); }}
          />
        </div>
      }
      center={
        hasProject
          ? (
            <ProjectWorkspace
              key={`${s.authRevision}:${s.id}:${s.threadId}`}
              id={s.id}
              threadId={s.threadId}
              config={s.config!}
              onViewArtifact={handleViewArtifact}
            />
          )
          : (
            <div className="flex h-full min-h-0 flex-col overflow-y-auto">
              <div className="flex flex-1 items-center justify-center p-4 sm:p-6">
                {s.config ? (
                  <EmptyState
                    onSend={async (message) => {
                      setCreateError("");
                      try {
                        // 走 studio.create：同步写入列表缓存再 setId，避免 invalidate 瞬间把选中冲掉
                        await s.create(message);
                      } catch (err) {
                        setCreateError(errorText(err));
                        throw err;
                      }
                    }}
                    onOpenBrief={handleOpenBrief}
                    sending={s.creating}
                    errorMessage={createError || undefined}
                  />
                ) : (
                  <div className="text-muted-foreground p-6 text-sm">
                    {s.authRequired ? "请填写访问令牌连接工作区。" : "正在连接服务…"}
                  </div>
                )}
              </div>
            </div>
          )
      }
      right={
        hasProject
          ? (
            <Workbench
              key={`workbench:${s.authRevision}:${s.id}`}
              id={s.id}
              config={s.config!}
              openRequest={openRequest}
              briefOpenRequest={briefOpenRequest}
            />
          )
          : <div className="text-muted-foreground p-6 text-center text-xs">选择或新建任务后在此查看产物。</div>
      }
    />
  );
}

function ProjectWorkspace({
  id,
  threadId,
  config,
  onViewArtifact,
}: {
  id: string;
  threadId: string;
  config: ServerConfig;
  onViewArtifact?: (stage: Stage, version: number, view?: ArtifactViewMode) => void;
}) {
  const w = useProjectWorkspace(id, config, threadId);
  useEffect(() => {
    for (const request of w.draftRequests) onViewArtifact?.(request.stage, request.version, request.view);
  }, [w.draftRequests, onViewArtifact]);
  return (
    <div className="flex h-full min-h-0 flex-col">
      {w.project && <div className="px-4 pt-2"><InterruptedRunNotice run={w.project.last_run} /></div>}
      {w.connection === "polling" && (
        <Alert variant="warning" className="mx-4 mt-2">
          连接断开了，正在自动重连。断开期间的进度会在重连后补上。
        </Alert>
      )}
      <div className="min-h-0 flex-1">
        <ChatPane
          items={w.items}
          threadId={threadId}
          project={w.project}
          loading={w.loading}
          sending={w.sending}
          running={w.running}
          placeholder={w.placeholder}
          connectionLabel={w.connectionLabel}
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
