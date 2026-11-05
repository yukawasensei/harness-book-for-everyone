import { useState } from "react";
import { Plus } from "lucide-react";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useFollowHighlight, FollowHighlightOverlay } from "@/hooks/use-follow-highlight";
import { filterProjects } from "../lib/thread-list";
import { ProjectThreadGroup } from "./ProjectThreadGroup";

export function SessionList({ projects, selectedId, onSelect, onCreate, creating }: {
  projects: ProjectDetail[]; selectedId: string;
  onSelect: (id: string) => void; onCreate: () => void; creating?: boolean;
}) {
  const [search, setSearch] = useState("");
  const filtered = filterProjects(projects, search);
  const { containerRef, onPointerMove, onPointerLeave, isVisible, highlightStyle } =
    useFollowHighlight<HTMLUListElement>({ selector: '[data-project-item="true"]' });

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      <div className="border-border/70 space-y-2 border-b px-3 py-2.5">
        <Button variant="subtle" size="sm" onClick={onCreate} disabled={creating} className="w-full h-7 text-xs font-medium">
          <Plus className="size-3.5" />新建项目
        </Button>
        <Input aria-label="搜索项目" placeholder="搜索项目" value={search} onChange={event => setSearch(event.target.value)} className="h-7 text-xs bg-muted/40 border-border/60 placeholder:text-muted-foreground/70" />
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <ul
          ref={containerRef}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          className="relative space-y-1 p-2"
          aria-label="项目列表"
        >
          <FollowHighlightOverlay isVisible={isVisible} style={highlightStyle} />
          {!filtered.length && <li className="text-muted-foreground px-2 py-4 text-center text-xs">{search.trim() ? "没有匹配的项目" : "尚无项目"}</li>}
          {filtered.map(project => (
            <ProjectThreadGroup key={project.id} project={project} selected={selectedId === project.id}
              onSelect={() => onSelect(project.id)} />
          ))}
        </ul>
      </ScrollArea>
    </div>
  );
}
