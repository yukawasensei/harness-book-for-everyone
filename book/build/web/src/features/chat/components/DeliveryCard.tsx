import { useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import type { WorkspaceChangedFile } from "@server/protocol";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { DeliveryConflictState } from "../hooks/use-project-workspace";
import type { PendingDeliveryCard } from "../lib/aggregate-timeline";
import type { OpenFileTabRequest } from "../lib/labels";
import { ComposerDock } from "./ComposerDock";
import { DeliveryFileList } from "./DeliveryFileList";

export { DeliveryResolvedLine } from "./DeliveryResolvedLine";

function ConflictNotice({
  changed,
  message,
  onOpenFileTab,
}: {
  changed: readonly WorkspaceChangedFile[];
  message: string;
  onOpenFileTab?: (request: OpenFileTabRequest) => void;
}) {
  return (
    <div
      role="alert"
      className="border-pending-border bg-pending-subtle/70 text-pending-text space-y-1.5 rounded-lg border px-3 py-2 text-xs"
    >
      <div className="flex items-start gap-2 font-medium">
        <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>{message || "交稿文件在交稿后已被改动，请确认后再采用。"}</span>
      </div>
      {changed.length > 0 ? (
        <ul className="space-y-1 pl-5">
          {changed.map(item => (
            <li key={item.path} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenFileTab?.({ path: item.path, mode: "preview" })}
                className="cursor-pointer font-mono text-2xs underline underline-offset-2"
              >
                {item.path}
              </button>
              <span className="text-2xs opacity-80">
                {item.current_hash === null ? "已删除" : "已改动"}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function DeliveryCard({
  delivery,
  busy = false,
  conflict,
  onAdopt,
  onCancelConflict,
  onRequestChanges,
  onOpenFileTab,
}: {
  delivery: PendingDeliveryCard;
  busy?: boolean;
  conflict?: DeliveryConflictState | null;
  onAdopt: (deliveryId: string, options?: { force?: boolean }) => Promise<void> | void;
  onCancelConflict?: () => void;
  onRequestChanges: (deliveryId: string, text: string) => Promise<void> | void;
  onOpenFileTab?: (request: OpenFileTabRequest) => void;
}) {
  const [filesExpanded, setFilesExpanded] = useState(false);
  const [editingChanges, setEditingChanges] = useState(false);
  const [note, setNote] = useState("");
  const prevIdRef = useRef(delivery.id);
  if (prevIdRef.current !== delivery.id) {
    prevIdRef.current = delivery.id;
    if (filesExpanded) setFilesExpanded(false);
    if (editingChanges) setEditingChanges(false);
    if (note) setNote("");
  }

  const activeConflict = conflict?.deliveryId === delivery.id ? conflict : null;
  const { storyboard } = delivery;
  const autoListed = delivery.files.filter(file => file.auto_listed).map(file => file.path);
  const changedSinceAdoption = delivery.files.filter(file => file.changed_since_adoption).map(file => file.path);

  return (
    <ComposerDock
      label="待审交稿"
      collapsedSummary={delivery.summary}
      resetKey={delivery.id}
      busy={busy}
      footer={
        editingChanges ? (
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => setEditingChanges(false)}
            >
              取消
            </Button>
            <Button
              type="button"
              size="sm"
              loading={busy}
              disabled={busy || !note.trim()}
              className={cn(
                !busy &&
                  "disabled:border-border/80 disabled:bg-muted disabled:text-muted-foreground/60 disabled:border disabled:opacity-100 disabled:shadow-none",
              )}
              onClick={() => {
                void Promise.resolve(onRequestChanges(delivery.id, note)).then(() => {
                  setEditingChanges(false);
                  setNote("");
                });
              }}
            >
              提交修改意见
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button" size="sm" variant="outline" disabled={busy}
              onClick={() => setEditingChanges(true)}
            >
              要求修改
            </Button>
            {activeConflict && onCancelConflict ? (
              <Button type="button" size="sm" variant="outline" disabled={busy} onClick={onCancelConflict}>取消</Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              loading={busy}
              onClick={() => onAdopt(delivery.id, activeConflict ? { force: true } : undefined)}
            >
              {activeConflict ? "按当前版本采用" : "采用"}
            </Button>
          </>
        )
      }
    >
      <div className="space-y-2.5" data-delivery-card={delivery.id}>
        <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">
          {delivery.summary}
        </p>
        {storyboard ? (
          <p className="text-muted-foreground text-xs">{storyboard.shot_count} 镜 · {storyboard.duration_s} 秒</p>
        ) : null}
        {autoListed.length ? (
          <p className="text-muted-foreground text-xs [overflow-wrap:anywhere]">程序补列：{autoListed.join("、")}</p>
        ) : null}
        {changedSinceAdoption.length ? (
          <p className="text-muted-foreground text-xs [overflow-wrap:anywhere]">已采用后又修改：{changedSinceAdoption.join("、")}</p>
        ) : null}

        <DeliveryFileList
          files={delivery.files}
          expanded={filesExpanded}
          onToggle={() => setFilesExpanded(prev => !prev)}
          onOpenFileTab={onOpenFileTab}
        />

        {activeConflict ? (
          <ConflictNotice
            changed={activeConflict.changed}
            message={activeConflict.message}
            onOpenFileTab={onOpenFileTab}
          />
        ) : null}

        {editingChanges ? (
          <Textarea
            aria-label="修改意见"
            placeholder="说明希望修改的地方…"
            value={note}
            onChange={event => setNote(event.target.value)}
            rows={3}
            disabled={busy}
            className="bg-surface-1 text-sm"
          />
        ) : null}
      </div>
    </ComposerDock>
  );
}
