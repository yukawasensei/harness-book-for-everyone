import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { useMotionPresets } from "@/hooks/use-motion-presets";
import type { Stage } from "../../../../../src/contracts/index.js";
import type { DirectionSelection } from "../../../../../src/contracts/directions.js";
import type { ProjectDetail, TimelineItem } from "../../../../../src/server/protocol.js";
import type { TimelineRow } from "../lib/append-event.js";
import { renderLiveRows, renderRunTranscript } from "../lib/render-timeline.js";
import { findReviewDecision, isFirstDirectionNote } from "../lib/direction-status.js";
import { threadTimeline } from "@/lib/api";
import { progressChip, ReworkDialog, stageNames, type ArtifactViewMode } from "@/features/artifacts";
import { useRevisionComposer, type DiagnosisContextRequest, type RevisionSend } from "../hooks/use-revision-composer";
import { EmptyState } from "./EmptyState";
import { UserMessage } from "./UserMessage";
import { AssistantText } from "./AssistantText";
import { DirectionsCard } from "./DirectionsCard";
import { ReviewCard } from "./ReviewCard";
import { SystemNotice } from "./SystemNotice";
import { RunStatusBar } from "./RunStatusBar";
import { Composer } from "./Composer";
import { AgentOrb } from "@/components/common/AgentOrb";

function openChipArtifact(
  project: ProjectDetail,
  onViewArtifact?: (stage: Stage, version: number, view?: ArtifactViewMode) => void,
) {
  const chip = progressChip(project);
  const state = project.stages[chip.stage];
  const version = state.adopted_version ?? state.versions[state.versions.length - 1] ?? 1;
  onViewArtifact?.(chip.stage, version);
}

function inferStoppedStage(items: TimelineItem[], index: number, text: string, project?: ProjectDetail | null): Stage {
  for (let i = index - 1; i >= 0; i--) if (items[i]?.kind === "run") return (items[i] as Extract<TimelineItem, { kind: "run" }>).stage;
  if (project?.last_run?.stage) return project.last_run.stage;
  for (const [stage, label] of Object.entries(stageNames) as [Stage, string][]) if (text.includes(label)) return stage;
  return "story";
}
function formatStoppedMessage(text: string, hasRunChecks: boolean): string {
  const normalized = text.replace(/运行已中断，已停下。?/g, "运行已停止。").replace(/已中断/g, "已停止");
  return hasRunChecks ? normalized : normalized.replace(/请检查运行记录后重试。?/g, "").trim() || "已停止。";
}

export function ChatPane({
  items: allItems, threadId, project, loading, sending, running, placeholder,
  diagnosisRequest, modelLabel, errorMessage, liveRows = [],
  onSend, onAbort, onViewArtifact, onAdopt, onDiscard, onRequestChanges, onSelectDirection, onOpenRunChecks,
}: {
  items: TimelineItem[]; threadId?: string; project?: ProjectDetail | null;
  loading?: boolean; sending?: boolean; running?: boolean; placeholder: string;
  connectionLabel?: string; modelLabel?: string; diagnosisRequest?: DiagnosisContextRequest | null;
  errorMessage?: string; liveRows?: TimelineRow[]; onSend: RevisionSend; onAbort?: () => void;
  onViewArtifact?: (stage: Stage, version: number, view?: ArtifactViewMode) => void;
  onAdopt?: (stage: Stage, version: number) => Promise<void> | void;
  onDiscard?: (stage: Stage, version: number) => Promise<void> | void;
  onRequestChanges?: (stage: Stage, version: number, note: string) => Promise<void> | void;
  onSelectDirection?: (selection: DirectionSelection) => Promise<void> | void;
  onOpenRunChecks?: (stage: Stage) => void;
}) {
  const items = threadId ? threadTimeline(allItems, threadId) : allItems;
  const revision = useRevisionComposer(project ?? null, threadId ?? "main", diagnosisRequest, onSend);
  const bottomRef = useRef<HTMLDivElement>(null);
  const { fadeInUp } = useMotionPresets();
  const initialItemIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  if (!loading && items.length > 0 && !initializedRef.current) {
    initializedRef.current = true;
    for (const item of items) {
      initialItemIdsRef.current.add(item.id);
    }
  }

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

      <div className="min-h-0 flex-1 space-y-chat-item overflow-y-auto px-4 sm:px-6 py-4" aria-label="时间线">
        {loading && (
          <div className="flex items-center gap-2 text-muted-foreground text-xs select-none">
            <AgentOrb size="sm" aria-label="正在读取时间线" />
            <span>正在读取时间线…</span>
          </div>
        )}

        {isEmpty && <EmptyState onSelectPrompt={revision.edit} />}

        {items.map((item, index) => {
          const isInitial = initialItemIdsRef.current.has(item.id);
          const motionProps = isInitial ? {} : fadeInUp;

          if (item.kind === "user_message") {
            return (
              <motion.div key={item.id} {...motionProps}>
                <UserMessage text={item.text} at={item.at} />
              </motion.div>
            );
          }
          if (item.kind === "assistant_note") {
            if (typeof item.direction_set === "number") {
              if (!isFirstDirectionNote(items, item)) return null;
              const dirVer = item.direction_set;
              const curVer = project?.directions?.current_version ?? dirVer;
              const isReplaced = curVer > dirVer;
              const selection = curVer === dirVer ? project?.directions?.selection : null;
              return (
                <motion.div key={item.id} {...motionProps}>
                  <DirectionsCard version={dirVer} isReplaced={isReplaced} selection={selection}
                    projectId={project?.id} threadId={threadId}
                    disabled={running || sending || revision.submitting} onSelect={onSelectDirection} />
                </motion.div>
              );
            }
            if (item.notice_kind && item.notice_kind !== "info") {
              const isInterrupted = item.notice_kind === "interrupted";
              const targetStage = isInterrupted ? inferStoppedStage(items, index, item.text, project) : null;
              return (
                <motion.div key={item.id} {...motionProps}>
                  <SystemNotice type={item.notice_kind} title={isInterrupted ? "已停止" : "系统提示"}
                    message={isInterrupted ? formatStoppedMessage(item.text, Boolean(onOpenRunChecks)) : item.text}
                    action={isInterrupted && targetStage ? { label: "继续", disabled: Boolean(running || sending || revision.submitting), onClick: () => { void onSend(`继续写${stageNames[targetStage]}`, null); } } : undefined}
                    secondaryAction={isInterrupted && onOpenRunChecks && targetStage ? { label: "检查运行记录", onClick: () => onOpenRunChecks(targetStage) } : undefined} />
                </motion.div>
              );
            }
            const prevItem = index > 0 ? items[index - 1] : null;
            const isConsecutiveAssistant = prevItem?.kind === "assistant_note" && !prevItem.direction_set && (!prevItem.notice_kind || prevItem.notice_kind === "info");
            return (
              <motion.div key={item.id} {...motionProps}>
                <AssistantText text={item.text} at={item.at} showHeader={!isConsecutiveAssistant} />
              </motion.div>
            );
          }
          if (item.kind === "run") {
            return (
              <motion.div key={item.id} {...motionProps} className="space-y-3">
                {item.status === "failed" && (
                  <SystemNotice type="error" title={`${item.stage} 运行失败`} message={item.stop_reason} />
                )}
                {renderRunTranscript(item.id, item.transcript ?? [], item.duration_ms)}
              </motion.div>
            );
          }
          if (item.kind === "review_request") {
            const decision = findReviewDecision(items, item.stage, item.version);
            return (
              <motion.div key={item.id} {...motionProps}>
                <ReviewCard stage={item.stage} version={item.version} projectId={project?.id}
                  isReplaced={(project?.stages[item.stage].versions.some(version => version > item.version) ?? false)
                    || items.some(row => row.kind === "review_request" && row.stage === item.stage && row.version > item.version)}
                  decision={decision?.decision} note={decision?.note}
                  onViewArtifact={onViewArtifact} onAdopt={onAdopt} onDiscard={onDiscard} onRequestChanges={onRequestChanges} />
              </motion.div>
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
