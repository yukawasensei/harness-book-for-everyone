import { useEffect, useRef, useState } from "react";
import type { WorkspaceEntry } from "@server/protocol";
import { AgentOrb } from "@/components/common/AgentOrb";
import type { DeliveryConflictState, SendMessagePayload } from "../hooks/use-project-workspace";
import type { PendingCard, TimelineEntry } from "../lib/aggregate-timeline";
import type { SkillOption } from "../lib/composer-triggers";
import type { OpenFileTabRequest } from "../lib/labels";
import { AssistantText } from "./AssistantText";
import { Composer } from "./Composer";
import { DeliveryCard, DeliveryResolvedLine } from "./DeliveryCard";
import { EmptyState } from "./EmptyState";
import { ProcessLine } from "./ProcessLine";
import { QuestionAnsweredLine, QuestionCard } from "./QuestionCard";
import { SystemNotice } from "./SystemNotice";
import { UserMessage } from "./UserMessage";

export function ChatPane({
  entries,
  projectId,
  pendingCard,
  loading = false,
  sending = false,
  running = false,
  stopping = false,
  cardBusy = false,
  deliveryConflict,
  skills = [],
  files = [],
  modelLabel,
  errorMessage,
  onSend,
  onAbort,
  onAnswerQuestion,
  onAdoptDelivery,
  onRequestDeliveryChanges,
  onOpenFileTab,
}: {
  entries: readonly TimelineEntry[];
  projectId?: string;
  pendingCard: PendingCard | null;
  loading?: boolean;
  sending?: boolean;
  running?: boolean;
  stopping?: boolean;
  cardBusy?: boolean;
  deliveryConflict?: DeliveryConflictState | null;
  skills?: readonly SkillOption[];
  files?: readonly WorkspaceEntry[];
  modelLabel?: string;
  errorMessage?: string;
  onSend: (payload: SendMessagePayload) => Promise<void> | void;
  onAbort?: () => void;
  onAnswerQuestion: (questionId: string, optionId: string) => Promise<void> | void;
  onAdoptDelivery: (deliveryId: string, opts?: { force?: boolean }) => Promise<void> | void;
  onRequestDeliveryChanges: (deliveryId: string, text: string) => Promise<void> | void;
  onOpenFileTab?: (request: OpenFileTabRequest) => void;
}) {
  const [draft, setDraft] = useState("");
  const viewportRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);

  useEffect(() => {
    if (!nearBottomRef.current) return;
    bottomRef.current?.scrollIntoView({ block: "nearest" });
  }, [entries, pendingCard, running]);

  function handleScroll() {
    const el = viewportRef.current;
    if (!el) return;
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
  }

  const isEmpty = !loading && entries.length === 0 && !pendingCard;

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col" aria-label="对话">
      <div
        ref={viewportRef}
        data-slot="message-scroller-viewport"
        onScroll={handleScroll}
        className="space-y-chat-item min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6"
        aria-label="时间线"
      >
        {loading ? (
          <div className="text-muted-foreground flex items-center gap-2 text-xs select-none">
            <AgentOrb size="sm" aria-label="正在读取时间线" />
            <span>正在读取时间线…</span>
          </div>
        ) : null}

        {isEmpty ? <EmptyState onSelectPrompt={setDraft} /> : null}

        {entries.map(entry => {
          if (entry.kind === "user_message") {
            return (
              <UserMessage
                key={entry.id}
                text={entry.text}
                at={entry.at}
                skillId={entry.skillId}
                refs={entry.refs}
              />
            );
          }
          if (entry.kind === "process_run") {
            return (
              <ProcessLine
                key={entry.id}
                run={entry}
                projectId={projectId}
                waitingForInput={Boolean(pendingCard)}
                onOpenFileTab={onOpenFileTab}
              />
            );
          }
          if (entry.kind === "assistant_message") {
            return (
              <AssistantText
                key={entry.id}
                text={entry.text}
                at={entry.at}
                streaming={entry.streaming}
                showHeader={entry.showHeader}
              />
            );
          }
          if (entry.kind === "question_resolved") {
            return (
              <QuestionAnsweredLine
                key={entry.id}
                questionId={entry.questionId}
                prompt={entry.prompt}
                optionLabel={entry.optionLabel}
                superseded={entry.superseded}
              />
            );
          }
          if (entry.kind === "delivery_resolved") {
            return (
              <DeliveryResolvedLine
                key={entry.id}
                entry={entry}
                onOpenFileTab={onOpenFileTab}
              />
            );
          }
          return (
            <SystemNotice
              key={entry.id}
              type="error"
              title="执行出错"
              message={entry.message}
            />
          );
        })}

        <div ref={bottomRef} />
      </div>

      {pendingCard ? (
        <div className="flex max-h-[45%] min-h-0 flex-col px-3 pt-1 sm:px-3.5">
          {pendingCard.kind === "question" ? (
            <QuestionCard
              question={pendingCard}
              busy={cardBusy || running}
              onAnswer={onAnswerQuestion}
            />
          ) : (
            <DeliveryCard
              delivery={pendingCard}
              busy={cardBusy || running}
              conflict={deliveryConflict}
              onAdopt={onAdoptDelivery}
              onRequestChanges={onRequestDeliveryChanges}
              onOpenFileTab={onOpenFileTab}
            />
          )}
        </div>
      ) : null}

      <Composer
        value={draft}
        onChange={setDraft}
        onSend={onSend}
        onAbort={onAbort}
        skills={skills}
        files={files}
        placeholder="描述你的想法，输入 / 选择技能，@ 引用文件…"
        modelLabel={modelLabel}
        running={running}
        sending={sending}
        stopping={stopping}
        errorMessage={errorMessage}
      />
    </section>
  );
}
