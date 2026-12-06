import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { RatingPage } from "@/features/rating";
import { TokenGate } from "@/features/auth";
import { EmptyState, useSkills, type OpenFileTabRequest } from "@/features/chat";
import { SessionList, useStudioSession } from "@/features/sessions";
import { formatApiError } from "@/lib/api";
import { AppShell } from "./AppShell";
import { ProjectWorkspace } from "./ProjectWorkspace";
import { WorkPanelHost, invokeOpenFileTab } from "./WorkPanelHost";

const DesignPreview = import.meta.env?.DEV
  ? lazy(() => import("./DesignPreview").then(module => ({ default: module.DesignPreview })))
  : null;

function showDesign(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).has("design") || window.location.hash === "#/design";
}

export function App() {
  if (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("rate")) {
    return <RatingPage />;
  }
  if (DesignPreview && showDesign()) {
    return <Suspense><DesignPreview /></Suspense>;
  }
  return <StudioApp />;
}

function StudioApp() {
  const s = useStudioSession();
  const [workPanelOpen, setWorkPanelOpen] = useState(false);
  const [projectSearchOpen, setProjectSearchOpen] = useState(false);
  const [connectionWarning, setConnectionWarning] = useState<string | null>(null);
  const [createError, setCreateError] = useState("");
  const skillsQuery = useSkills(Boolean(s.config));

  useEffect(() => {
    setConnectionWarning(null);
  }, [s.id, s.authRevision]);

  const handleOpenFileTab = useCallback((request: OpenFileTabRequest) => {
    if (!s.id) return;
    setWorkPanelOpen(true);
    invokeOpenFileTab({ projectId: s.id, ...request });
  }, [s.id]);

  const hasProject = Boolean(s.id && s.config);
  const selected = s.projects.find(project => project.id === s.id);
  const modeLabel = s.config?.mode === "demo"
    ? "离线演示 · 假模型 / 不发网络请求"
    : s.authRequired ? "托管工作区 · 使用令牌连接" : "本地工作区 · 对话驱动";

  return (
    <AppShell
      hasProject={hasProject}
      artifactsOpen={workPanelOpen}
      onArtifactsOpenChange={setWorkPanelOpen}
      projectTitle={selected?.title || undefined}
      modeLabel={modeLabel}
      settingsContent={s.authRequired ? <TokenGate userId={s.config?.user_id} error={s.error} onConnected={s.reconnect} /> : undefined}
      connectionWarning={connectionWarning}
      onSearchProjects={() => setProjectSearchOpen(true)}
      onCreateProject={() => { setCreateError(""); s.setId(""); }}
      left={
        <div className="flex h-full min-h-0 flex-col">
          {s.error && !s.authRequired ? (
            <p className="text-destructive-text px-3 py-2 text-sm" role="alert">{s.error}</p>
          ) : null}
          <SessionList
            projects={s.projects}
            selectedId={s.id}
            creating={s.creating}
            onSelect={s.setId}
            onCreate={() => { setCreateError(""); s.setId(""); }}
            onRename={s.renameProject}
            onDelete={s.deleteProject}
            searchOpen={projectSearchOpen}
            onSearchOpenChange={setProjectSearchOpen}
          />
        </div>
      }
      center={
        hasProject ? (
          <ProjectWorkspace
            key={`${s.authRevision}:${s.id}`}
            id={s.id}
            config={s.config!}
            onOpenFileTab={handleOpenFileTab}
            onConnectionWarning={setConnectionWarning}
          />
        ) : (
          <div className="flex h-full min-h-0 flex-col overflow-y-auto">
            <div className="flex flex-1 items-center justify-center p-4 sm:p-6">
              {s.config ? (
                <EmptyState
                  skills={skillsQuery.data?.skills}
                  modelLabel={s.config.model}
                  onSend={async payload => {
                    setCreateError("");
                    try {
                      await s.create(payload.text, { skillId: payload.skillId, refs: payload.refs });
                    } catch (err) {
                      setCreateError(formatApiError(err, "创建项目失败"));
                      throw err;
                    }
                  }}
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
        hasProject ? (
          <WorkPanelHost key={`workpanel:${s.authRevision}:${s.id}`} projectId={s.id} />
        ) : (
          <div className="text-muted-foreground p-6 text-center text-xs">
            选择或新建项目后在此查看工作区文件。
          </div>
        )
      }
    />
  );
}
