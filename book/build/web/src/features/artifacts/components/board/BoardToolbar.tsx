import type { ReactNode } from "react";
import { Download } from "lucide-react";
import type { Board } from "../../../../../../src/contracts/index.js";
import { Button } from "@/components/ui/button";

export function BoardToolbar({
  board,
  revisionSummary,
  version,
  isRevised,
  title,
  onExport,
}: {
  board: Board;
  revisionSummary?: ReactNode;
  projectId?: string;
  version?: number | null;
  onExport?: () => void;
  isRevised?: boolean;
  title?: string;
}) {
  const totalDuration = board.shots.reduce((sum, shot) => sum + shot.duration_s, 0);

  return (
    <div className="space-y-3 border-b border-border/80 pb-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-1.5 text-xs font-medium tracking-[0.04em] text-primary">
            {version != null ? `分镜板 · 第 ${version} 版` : "分镜板"}
          </div>
          <h2 className="font-serif text-2xl font-bold leading-tight tracking-tight text-foreground">
            {title || "分镜板"}
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-xs font-medium text-muted-foreground">
            共 {board.shots.length} 镜 · 合计 {totalDuration} 秒
          </p>
          {onExport && (
            <Button type="button" variant="outline" size="sm" onClick={onExport} className="h-8 gap-1.5 px-2.5 text-xs">
              <Download className="size-3.5" aria-hidden />
              <span>导出分镜</span>
            </Button>
          )}
        </div>
      </div>

      {revisionSummary}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-model shrink-0" aria-hidden="true" />
          <span className="text-model font-medium">蓝＝AI 写的</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-injected shrink-0" aria-hidden="true" />
          <span className="text-injected font-medium">绿＝设定集原样带入</span>
        </span>
      </div>

      {isRevised && (
        <p className="rounded-md bg-primary/10 px-2.5 py-1 text-xs text-primary">
          高亮：本版重交的场次；其余场沿用原稿。
        </p>
      )}
    </div>
  );
}
