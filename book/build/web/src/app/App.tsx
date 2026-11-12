import { RatingPage } from "@/features/rating";
import { useCallback, useEffect, useState } from "react";
import type { Stage } from "../../../src/contracts/index.js";
import { ProjectWorkspace } from "./ProjectWorkspace";
import { AppShell } from "./AppShell";
import { DesignPreview } from "./DesignPreview";
import { SessionList, SessionTreePreview, useStudioSession } from "@/features/sessions";
import { EmptyState, type RevisionContext } from "@/features/chat";
import { RunChecksDrawer, readerMessage, type ArtifactViewMode } from "@/features/artifacts";
import { Workbench, type OpenArtifactTabInput } from "@/features/workbench";
import { TokenGate } from "@/features/auth";

const errorText = (err: unknown) => err instanceof Error ? readerMessage(err.message) : "创建项目失败";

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
  const [projectSearchOpen, setProjectSearchOpen] = useState(false);
  const [connectionWarning, setConnectionWarning] = useState<string | null>(null);
  const [runChecks, setRunChecks] = useState<{ projectId: string; stage: Stage; version: number | null } | null>(null);
  const [diagnosisRequest, setDiagnosisRequest] = useState<{ context: RevisionContext; nonce: number } | null>(null);
  const [createError, setCreateError] = useState("");

  useEffect(() => {
    setOpenRequest(null);
    setConnectionWarning(null);
    setRunChecks(null);
    setDiagnosisRequest(null);
  }, [s.id, s.threadId, s.authRevision]);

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
    <>
    <AppShell
      hasProject={hasProject}
      artifactsOpen={artifactsOpen}
      onArtifactsOpenChange={setArtifactsOpen}
      projectTitle={selected?.title || undefined}
      modeLabel={modeLabel}
      settingsContent={s.authRequired ? <TokenGate userId={s.config?.user_id} error={s.error} onConnected={s.reconnect} /> : undefined}
      connectionWarning={connectionWarning}
      onSearchProjects={() => setProjectSearchOpen(true)}
      onCreateProject={() => { setCreateError(""); s.setId(""); }}
      left={
        <div className="flex h-full min-h-0 flex-col">
          {s.error && !s.authRequired && <p className="text-destructive px-3 py-2 text-sm" role="alert">{s.error}</p>}
          <SessionList
            projects={s.projects}
            selectedId={s.id}
            creating={s.creating}
            onSelect={s.setId}
            onCreate={() => { setCreateError(""); s.setId(""); }}
            searchOpen={projectSearchOpen}
            onSearchOpenChange={setProjectSearchOpen}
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
              onConnectionWarning={setConnectionWarning}
              diagnosisRequest={diagnosisRequest}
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
              onOpenRunChecks={setRunChecks}
            />
          )
          : <div className="text-muted-foreground p-6 text-center text-xs">选择或新建项目后在此查看产物。</div>
      }
    />
    {runChecks && runChecks.projectId === s.id && <RunChecksDrawer
      key={`${runChecks.projectId}:${runChecks.stage}:${runChecks.version}`}
      open onOpenChange={open => { if (!open) setRunChecks(null); }}
      projectId={runChecks.projectId} target={runChecks}
      onSelectDiagnosisIssues={payload => {
        if (runChecks.version === null || !payload.issue_ids.length) return;
        setDiagnosisRequest(current => ({ nonce: (current?.nonce ?? 0) + 1,
          context: { projectId: runChecks.projectId, threadId: s.threadId, stage: runChecks.stage, version: runChecks.version!,
            diagnosis: { diagnosisId: payload.diagnosis_id, issueIds: payload.issue_ids } },
        }));
        setRunChecks(null);
      }}
    />}
    </>
  );
}
