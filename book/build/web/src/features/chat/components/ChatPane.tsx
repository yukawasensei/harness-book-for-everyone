import { useEffect, useRef } from "react";
import type { Stage } from "../../../../../src/contracts/index.js";
import type { DirectionSelection } from "../../../../../src/contracts/directions.js";
import type { ProjectDetail, TimelineItem } from "../../../../../src/server/protocol.js";
import type { TimelineRow } from "../lib/append-event.js";
import { renderLiveRows, renderRunTranscript } from "../lib/render-timeline.js";
import { findReviewDecision, isFirstDirectionNote } from "../lib/direction-status.js";
import { threadTimeline } from "@/lib/api";
import { progressChip, ReworkDialog, type ArtifactViewMode } from "@/features/artifacts";
import { useRevisionComposer, type DiagnosisContextRequest, type RevisionSend } from "../hooks/use-revision-composer";
import { EmptyState } from "./EmptyState";
import { UserMessage } from "./UserMessage";
import { AssistantText } from "./AssistantText";
import { DirectionsCard } from "./DirectionsCard";
import { ReviewCard } from "./ReviewCard";
import { SystemNotice } from "./SystemNotice";
import { RunStatusBar } from "./RunStatusBar";
import { Composer } from "./Composer";

function openChipArtifact(
  project: ProjectDetail,
  onViewArtifact?: (stage: Stage, version: number, view?: ArtifactViewMode) => void,
) {
  const chip = progressChip(project);
  const state = project.stages[chip.stage];
  const version = state.adopted_version ?? state.versions[state.versions.length - 1] ?? 1;
  onViewArtifact?.(chip.stage, version);
}

export function ChatPane({
  items: allItems,
  threadId,
  project,
  loading,
  sending,
  running,
  placeholder,
  diagnosisRequest,
  modelLabel,
  errorMessage,
  liveRows = [],
  onSend,
  onAbort,
  onViewArtifact,
  onAdopt,
  onDiscard,
  onRequestChanges,
  onSelectDirection,
}: {
  items: TimelineItem[];
  threadId?: string;
  project?: ProjectDetail | null;
  loading?: boolean;
  sending?: boolean;
  running?: boolean;
  placeholder: string;
  connectionLabel?: string;
  modelLabel?: string;
  diagnosisRequest?: DiagnosisContextRequest | null;
  errorMessage?: string;
  liveRows?: TimelineRow[];
  onSend: RevisionSend;
  onAbort?: () => void;
  onViewArtifact?: (stage: Stage, version: number, view?: ArtifactViewMode) => void;
  onAdopt?: (stage: Stage, version: number) => Promise<void> | void;
  onDiscard?: (stage: Stage, version: number) => Promise<void> | void;
  onRequestChanges?: (stage: Stage, version: number, note: string) => Promise<void> | void;
  onSelectDirection?: (selection: DirectionSelection) => Promise<void> | void;
}) {
  const items = threadId ? threadTimeline(allItems, threadId) : allItems;
  const revision = useRevisionComposer(project ?? null, threadId ?? "main", diagnosisRequest, onSend);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "nearest" });
  }, [items, liveRows, running]);

  const isEmpty = !loading && !items.length && !liveRows.length;
  const chip = project ? progressChip(project) : null;

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col" aria-label="对话">
      {project && chip && (
        <div className="border-border/60 bg-muted/20 border-b px-4 py-2 lg:hidden">
          <button
            type="button"
            onClick={() => openChipArtifact(project, onViewArtifact)}
            className="hover:bg-accent/70 border-border/70 bg-background/80 text-foreground inline-flex max-w-full items-center rounded-md border px-2.5 py-1 text-xs transition-colors"
            aria-label={`打开产物：${chip.text}`}
          >
            <span className="truncate">{chip.text}</span>
          </button>
        </div>
      )}

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 sm:px-6 py-4" aria-label="时间线">
        {loading && <p className="text-muted-foreground text-xs">正在读取时间线…</p>}

        {isEmpty && <EmptyState onSelectPrompt={revision.edit} />}

        {items.map((item, index) => {
          if (item.kind === "user_message") {
            return <UserMessage key={item.id} text={item.text} at={item.at} />;
          }
          if (item.kind === "assistant_note") {
            if (typeof item.direction_set === "number") {
              if (!isFirstDirectionNote(items, item)) return null;
              const dirVer = item.direction_set;
              const curVer = project?.directions?.current_version ?? dirVer;
              const isReplaced = curVer > dirVer;
              const selection = curVer === dirVer ? project?.directions?.selection : null;
              return (
                <DirectionsCard
                  key={item.id}
                  version={dirVer}
                  isReplaced={isReplaced}
                  selection={selection}
                  projectId={project?.id}
                  threadId={threadId}
                  disabled={running || sending || revision.submitting}
                  onSelect={onSelectDirection}
                />
              );
            }
            if (item.notice_kind && item.notice_kind !== "info") {
              const noticeType = item.notice_kind === "interrupted" ? "error" : item.notice_kind;
              return <SystemNotice key={item.id} type={noticeType} title="系统提示" message={item.text} />;
            }
            const prevItem = index > 0 ? items[index - 1] : null;
            const isConsecutiveAssistant = prevItem?.kind === "assistant_note" && !prevItem.direction_set && (!prevItem.notice_kind || prevItem.notice_kind === "info");
            return <AssistantText key={item.id} text={item.text} at={item.at} showHeader={!isConsecutiveAssistant} />;
          }
          if (item.kind === "run") {
            return (
              <div key={item.id} className="space-y-3">
                {item.status === "failed" && (
                  <SystemNotice type="error" title={`${item.stage} 运行失败`} message={item.stop_reason} />
                )}
                {renderRunTranscript(item.id, item.transcript ?? [])}
              </div>
            );
          }
          if (item.kind === "review_request") {
            const decision = findReviewDecision(items, item.stage, item.version);
            return (
              <ReviewCard
                key={item.id}
                stage={item.stage}
                version={item.version}
                projectId={project?.id}
                isReplaced={(project?.stages[item.stage].versions.some(version => version > item.version) ?? false)
                  || items.some(row => row.kind === "review_request" && row.stage === item.stage && row.version > item.version)}
                decision={decision?.decision}
                note={decision?.note}
                onViewArtifact={onViewArtifact}
                onAdopt={onAdopt}
                onDiscard={onDiscard}
                onRequestChanges={onRequestChanges}
              />
            );
          }
          return null;
        })}

        {renderLiveRows(liveRows)}

        {running && (
          <RunStatusBar
            stage={project?.running?.stage}
          />
        )}

        <div ref={bottomRef} />
      </div>

      <Composer
        value={revision.text}
        onChange={revision.edit}
        onSend={revision.send}
        onAbort={onAbort}
        placeholder={revision.context ? "说说修改意见…" : placeholder}
        revision={revision.context}
        onClearRevision={revision.clear}
        modelLabel={modelLabel}
        running={running}
        sending={sending || revision.submitting || Boolean(revision.staging)}
        errorMessage={revision.error || errorMessage}
      />
      {revision.staging && <ReworkDialog operation="revise" staging busy={revision.confirming} error={revision.error}
        onCancel={revision.cancelStaging} onConfirm={revision.confirmStaging} />}
    </section>
  );
}
