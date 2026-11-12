import type { ReactNode } from "react";
import type { Board } from "../../../../../../src/contracts/index.js";

export function BoardToolbar({
  board,
  revisionSummary,
  isRevised,
}: {
  board: Board;
  revisionSummary?: ReactNode;
  projectId?: string;
  version?: number | null;
  onExport?: () => void;
  isRevised?: boolean;
}) {
  const totalDuration = board.shots.reduce((sum, shot) => sum + shot.duration_s, 0);

  return (
    <div className="space-y-2 border-b border-border/70 pb-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold text-foreground">分镜</h2>
        <p className="text-xs font-medium text-foreground">
          共 {board.shots.length} 镜 · 合计 {totalDuration} 秒
        </p>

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
