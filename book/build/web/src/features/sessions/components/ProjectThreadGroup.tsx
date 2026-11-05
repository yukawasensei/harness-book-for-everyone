import { useEffect, useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import type { ProjectDetail, ThreadSummary } from "../../../../../src/server/protocol.js";
import { StatusIndicator } from "@/components/common/StatusIndicator";
import { TreeRow } from "@/components/common/TreeRow";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useFollowHighlight, FollowHighlightOverlay } from "@/hooks/use-follow-highlight";
import { cn } from "@/lib/utils";
import { projectStatus } from "../lib/thread-list";
import { ThreadRow } from "./ThreadRow";

export function ProjectThreadGroup({ project, threads, selected, selectedThreadId, searching, loading, error,
  onSelect, onSelectThread, onCreateThread, onRenameThread,
}: {
  project: ProjectDetail; threads: ThreadSummary[]; selected: boolean; selectedThreadId: string;
  searching: boolean; loading?: boolean; error?: string;
  onSelect: () => void; onSelectThread: (threadId: string) => void;
  onCreateThread: () => Promise<void>; onRenameThread: (threadId: string, title: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(selected);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const { containerRef, onPointerMove, onPointerLeave, isVisible, highlightStyle } =
    useFollowHighlight<HTMLUListElement>();

  useEffect(() => { if (selected) setOpen(true); }, [selected]);
  const expanded = searching || open;

  async function create() {
    setCreating(true); setCreateError("");
    try { await onCreateThread(); setOpen(true); }
    catch (err) { setCreateError(err instanceof Error ? err.message : "新建会话失败"); }
    finally { setCreating(false); }
  }
  return (
    <li>
      <Collapsible open={expanded} onOpenChange={setOpen}>
        <div className="group/project flex min-w-0 items-center gap-1">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="icon" className="size-6 shrink-0 text-muted-foreground hover:text-foreground" aria-label={`${expanded ? "收起" : "展开"}项目：${project.title}`}>
              <ChevronDown className={cn("size-3.5 transition-transform duration-moderate ease-fluid", !expanded && "-rotate-90")} />
            </Button>
          </CollapsibleTrigger>
          <TreeRow asChild active={selected} data-project-item="true" className="w-auto min-w-0 flex-1">
            <Button variant="ghost" className="h-auto w-auto min-w-0 justify-start" onClick={() => { setOpen(true); onSelect(); }}>
              <span className="min-w-0 flex-1 truncate font-semibold text-foreground text-ui">{project.title || "未命名项目"}</span>
              <StatusIndicator value={{ kind: "process", status: projectStatus(project) }} showLabel={false} className="shrink-0" />
            </Button>
          </TreeRow>
          <Button variant="ghost" size="icon" disabled={creating} onClick={() => { void create(); }}
            className="size-6 shrink-0 opacity-0 group-hover/project:opacity-100 focus-visible:opacity-100 text-muted-foreground hover:text-foreground"
            aria-label={`新会话：${project.title}`}><Plus className="size-3.5" /></Button>
        </div>
        {(createError || error) && <p role="alert" className="text-destructive px-2 py-1 text-xs">{createError || error}</p>}
        <CollapsibleContent>
          {loading && <p className="text-muted-foreground px-4 py-1 text-xs">正在读取会话…</p>}
          <ul
            ref={containerRef}
            onPointerMove={onPointerMove}
            onPointerLeave={onPointerLeave}
            aria-label={`${project.title}的会话`}
            className="relative space-y-0.5 pl-3.5 border-l border-border/40 ml-3.5 my-1"
          >
            <FollowHighlightOverlay isVisible={isVisible} style={highlightStyle} />
            {threads.map(thread => <ThreadRow key={thread.id} thread={thread} selected={selected && selectedThreadId === thread.id}
              onSelect={() => { setOpen(true); onSelectThread(thread.id); }} onRename={title => onRenameThread(thread.id, title)} />)}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}
