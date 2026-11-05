import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import type { Stage } from "../../../../../src/contracts/index.js";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { endpoints, queryKeys } from "@/lib/api";
import { Alert } from "@/components/ui/alert";

export function BibleImpactNotice({ project, stage, version = null }: { project: ProjectDetail; stage: Stage; version?: number | null }) {
  if (stage === "bible") return version !== null && version > 1 ? <BibleRevisionImpact project={project} version={version} /> : null;
  return stage === "board" && project.bible_impact ? <ImpactContent impact={project.bible_impact} /> : null;
}

function BibleRevisionImpact({ project, version }: { project: ProjectDetail; version: number }) {
  const revisionImpact = useQuery({
    queryKey: queryKeys.bibleImpact(project.id, version, project.stages.board.versions.at(-1), project.version_metadata?.bible?.[version]?.revision.revise_from),
    queryFn: ({ signal }) => endpoints.projects.bibleImpact(project.id, version, signal),
  });
  if (revisionImpact.error) {
    return <Alert variant="warning">设定影响分析读取失败：{revisionImpact.error.message}</Alert>;
  }
  return revisionImpact.data ? <ImpactContent impact={revisionImpact.data} /> : null;
}

function ImpactContent({ impact }: { impact: NonNullable<ProjectDetail["bible_impact"]> }) {
  const [open, setOpen] = useState(() => impact.changes.length > 0);
  if (!impact.unknown && impact.from !== null && impact.from === impact.to) return null;

  const fieldLabels: Record<string, string> = {
    appearance: "外观",
    description: "固定描述",
    added: "新增",
    removed: "移除",
  };

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-md border border-border/80 p-2.5 text-xs">
      <CollapsibleTrigger className="hover:text-primary flex w-full items-center justify-between font-medium">
        <span>设定影响分析（设定集 v{impact.from ?? "?"} → v{impact.to ?? "?"}）</span>
        <ChevronDown className={cn("size-3.5 transition-transform duration-moderate ease-fluid", open && "rotate-180")} />
      </CollapsibleTrigger>
      <CollapsibleContent forceMount className="mt-2 space-y-1.5 text-muted-foreground pt-1 border-t border-border/60">
        {impact.unknown ? (
          <p>未知来源，无法可靠比较；请人工检查。</p>
        ) : impact.changes.length > 0 ? (
          <>
            <ul className="list-disc pl-4 space-y-0.5">
              {impact.changes.map(c => (
                <li key={c.id}>
                  {c.name}（{c.id}）：{c.fields.map(f => fieldLabels[f] ?? f).join("、")}
                </li>
              ))}
            </ul>
            <p>受影响镜头：{impact.shots.join("、") || "无"}</p>
          </>
        ) : (
          <p>没有设定条目变化。</p>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
