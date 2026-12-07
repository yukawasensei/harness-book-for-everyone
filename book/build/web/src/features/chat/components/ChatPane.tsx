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
import { ProcessLine, shouldRenderProcessLine } from "./ProcessLine";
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
  onCancelDeliveryConflict,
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
  onCancelDeliveryConflict?: () => void;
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
  const visibleEntries = entries.filter(entry => entry.kind !== "process_run" || shouldRenderProcessLine(entry));
  const dockCard = pendingCard ? (
    pendingCard.kind === "question" ? (
      <QuestionCard question={pendingCard} busy={cardBusy || running} onAnswer={onAnswerQuestion} />
    ) : (
      <DeliveryCard
        delivery={pendingCard}
        busy={cardBusy || running}
        conflict={deliveryConflict}
        onAdopt={onAdoptDelivery}
        onCancelConflict={onCancelDeliveryConflict}
        onRequestChanges={onRequestDeliveryChanges}
        onOpenFileTab={onOpenFileTab}
      />
    )
  ) : undefined;

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col" aria-label="对话">
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={viewportRef}
          data-slot="message-scroller-viewport"
          onScroll={handleScroll}
          className="min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-7 sm:px-6"
          aria-label="时间线"
        >
          {loading ? (
            <div className="text-muted-foreground flex items-center gap-2 text-xs select-none">
              <AgentOrb size="sm" aria-label="正在读取时间线" />
              <span>正在读取时间线…</span>
            </div>
          ) : null}

          {isEmpty ? <EmptyState onSelectPrompt={setDraft} /> : null}

          {visibleEntries.map((entry, index) => (
            <div key={entry.id} className={index === 0 ? undefined : entry.kind === "user_message" ? "mt-7" : "mt-3"}>
              {entry.kind === "user_message" ? (
                <UserMessage text={entry.text} at={entry.at} skillId={entry.skillId} refs={entry.refs} />
              ) : entry.kind === "process_run" ? (
                <ProcessLine run={entry} projectId={projectId} waitingForInput={Boolean(pendingCard)} onOpenFileTab={onOpenFileTab} />
              ) : entry.kind === "assistant_message" ? (
                <AssistantText text={entry.text} at={entry.at} streaming={entry.streaming} showHeader={entry.showHeader} />
              ) : entry.kind === "question_resolved" ? (
                <QuestionAnsweredLine questionId={entry.questionId} prompt={entry.prompt} optionLabel={entry.optionLabel} superseded={entry.superseded} />
              ) : entry.kind === "delivery_resolved" ? (
                <>
                  <DeliveryResolvedLine entry={entry} onOpenFileTab={onOpenFileTab} />
                  {entry.nextStep ? (
                    <SystemNotice
                      className="mt-1.5 [&>span]:whitespace-pre-wrap [&>span]:wrap-anywhere"
                      title={`已采用。建议下一步：${entry.nextStep}。需要继续请回复确认，也可以直接说想修改的地方。`}
                    />
                  ) : null}
                </>
              ) : (
                <SystemNotice type="error" title="执行出错" message={entry.message} />
              )}
            </div>
          ))}

          <div ref={bottomRef} />
        </div>
        <div aria-hidden="true" className="from-transparent to-chat pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-b" />
      </div>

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
        dock={dockCard}
      />
    </section>
  );
}
