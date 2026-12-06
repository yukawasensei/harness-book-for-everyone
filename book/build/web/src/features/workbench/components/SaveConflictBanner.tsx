import { useState } from "react";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SaveConflict } from "../lib/save-conflict";
import { buildLocalDiffRows } from "../lib/unified-diff";

export function SaveConflictBanner({
  conflict,
  latestServerContent,
  saving,
  onDiscard,
  onOverwrite,
}: {
  conflict: SaveConflict;
  latestServerContent: string | undefined;
  saving: boolean;
  onDiscard: () => void;
  onOverwrite: () => void;
}) {
  const [showDiff, setShowDiff] = useState(false);
  const diffRows = showDiff
    ? buildLocalDiffRows(latestServerContent ?? "", conflict.draftContent)
    : [];

  return (
    <Alert
      variant="warning"
      role="alert"
      className="space-y-3 border border-pending-border [&>svg]:static [&>svg]:left-auto [&>svg]:top-auto"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div className="min-w-0 space-y-1">
            <AlertTitle className="text-sm text-foreground">{conflict.message}</AlertTitle>
            <AlertDescription className="text-xs text-muted-foreground">
              {conflict.currentHash === null
                ? "该文件在工作区中已被删除；覆盖将按你的草稿重新保存。"
                : "你读取之后工作区内容已更新。请先查看对比，再决定放弃修改或覆盖保存。"}
            </AlertDescription>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowDiff(open => !open)}
            className="h-7 px-2.5 text-xs"
          >
            {showDiff ? "收起对比" : "查看对比"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={saving}
            onClick={onDiscard}
            className="h-7 px-2.5 text-xs"
          >
            放弃我的修改
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            loading={saving}
            onClick={onOverwrite}
            className="h-7 px-2.5 text-xs"
          >
            覆盖
          </Button>
        </div>
      </div>

      {showDiff && (
        <div className="max-h-64 overflow-auto rounded-md border border-border bg-paper font-mono text-xs">
          <div className="border-b border-border bg-muted/40 px-2.5 py-1 text-2xs text-muted-foreground">
            - 工作区最新版本 / + 我的未保存修改
          </div>
          {diffRows.length === 0 ? (
            <p className="p-2.5 text-muted-foreground">内容没有差异。</p>
          ) : (
            diffRows.map((row, idx) => (
              <div
                key={idx}
                className={cn(
                  "flex px-2 py-0.5 leading-relaxed",
                  row.kind === "add" && "bg-success-subtle text-foreground",
                  row.kind === "remove" && "bg-destructive-subtle text-foreground",
                )}
              >
                <span className="w-8 shrink-0 select-none text-right pr-2 text-muted-foreground">
                  {row.oldLine ?? ""}
                </span>
                <span className="w-8 shrink-0 select-none text-right pr-2 text-muted-foreground">
                  {row.newLine ?? ""}
                </span>
                <span className="w-4 shrink-0 select-none text-muted-foreground">
                  {row.kind === "add" ? "+" : row.kind === "remove" ? "-" : " "}
                </span>
                <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                  {row.text || " "}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </Alert>
  );
}
