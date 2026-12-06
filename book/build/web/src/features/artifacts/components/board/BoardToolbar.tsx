import type { ReactNode } from "react";
import { Lock, PenLine } from "lucide-react";
import type { Board } from "../../../../../../src/contracts/index.js";

export function BoardToolbar({
  board,
  revisionSummary,
  version,
  isRevised,
  title,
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
        </div>
      </div>

      {revisionSummary}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 font-medium text-secondary-foreground">
          <PenLine className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span>AI 编写</span>
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-r border-l-2 border-injected bg-adopted-subtle/75 px-2 py-0.5 font-medium text-adopted-text">
          <Lock className="size-3 shrink-0" aria-hidden="true" />
          <span>设定集原样带入</span>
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
