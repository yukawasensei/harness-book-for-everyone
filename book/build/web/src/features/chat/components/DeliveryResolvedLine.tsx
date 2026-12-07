import { CheckCircle2, FileText, MessageSquarePlus } from "lucide-react";
import type { DeliveryResolvedEntry } from "../lib/aggregate-timeline";
import type { OpenFileTabRequest } from "../lib/labels";

export function DeliveryResolvedLine({
  entry,
  onOpenFileTab,
}: {
  entry: DeliveryResolvedEntry;
  onOpenFileTab?: (request: OpenFileTabRequest) => void;
}) {
  const label =
    entry.decision === "adopted"
      ? "已采用交稿"
      : entry.decision === "changes_requested"
        ? "已要求修改"
        : "历史交稿已被新交稿替代";

  return (
    <div
      data-resolved-delivery={entry.deliveryId}
      className="bg-surface-2 border-hairline max-w-2xl space-y-1.5 rounded-lg border px-3 py-2 text-xs"
    >
      <div className="flex min-w-0 items-center gap-2">
        {entry.decision === "adopted" ? (
          <CheckCircle2 className="text-adopted-text size-3.5 shrink-0" aria-hidden />
        ) : (
          <MessageSquarePlus className="text-pending-text size-3.5 shrink-0" aria-hidden />
        )}
        <span className="shrink-0 font-medium whitespace-nowrap text-foreground">{label}</span>
        {entry.summary ? (
          <span className="text-muted-foreground min-w-0 flex-1 truncate">· {entry.summary}</span>
        ) : null}
      </div>
      {entry.note ? (
        <p className="text-muted-foreground pl-5 whitespace-pre-wrap">{entry.note}</p>
      ) : null}
      {entry.files.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 pl-5">
          {entry.files.map(file => file.hash === null ? (
            <span key={file.path} className="border-hairline text-muted-foreground rounded border px-2 py-0.5 font-mono text-2xs">
              {file.path} · 已删除
            </span>
          ) : (
            <button
              key={file.path}
              type="button"
              onClick={() => onOpenFileTab?.({ path: file.path, mode: "preview" })}
              className="bg-surface-1 hover:bg-accent border-hairline inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-0.5 font-mono text-2xs text-foreground transition-colors"
            >
              <FileText className="text-muted-foreground size-3 shrink-0" aria-hidden />
              <span>{file.path}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
