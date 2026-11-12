import type { ReactNode } from "react";

/** 简报分组标题 + 内容区。 */
export function BriefGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-muted-foreground text-xs font-semibold tracking-wide">
        {title}
      </h3>
      <div className="space-y-2 border-t border-border/50 pt-1.5">{children}</div>
    </section>
  );
}
