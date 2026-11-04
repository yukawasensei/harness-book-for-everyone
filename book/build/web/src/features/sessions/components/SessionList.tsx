import { Plus } from "lucide-react";
import type { ProjectDetail, ThreadSummary } from "../../../../../src/server/protocol.js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { filterProjectThreads } from "../lib/thread-list";
import { ProjectThreadGroup } from "./ProjectThreadGroup";

export function SessionList({ projects, selectedId, selectedThreadId, threadsByProject, search, onSearchChange,
  onSelect, onSelectThread, onCreate, onCreateThread, onRenameThread, creating, loadingProjects = [], errors = {},
}: {
  projects: ProjectDetail[]; selectedId: string; selectedThreadId: string;
  threadsByProject: Record<string, ThreadSummary[]>; search: string; onSearchChange: (text: string) => void;
  onSelect: (id: string) => void; onSelectThread: (id: string, threadId: string) => void;
  onCreate: () => void; onCreateThread: (id: string) => Promise<void>;
  onRenameThread: (id: string, threadId: string, title: string) => Promise<void>;
  creating?: boolean; loadingProjects?: string[]; errors?: Record<string, string>;
}) {
  const groups = filterProjectThreads(projects, threadsByProject, search);
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-x-hidden">
      <div className="border-border/80 space-y-2 border-b px-3 py-2.5">
        <Button size="sm" onClick={onCreate} disabled={creating} className="w-full"><Plus />新建项目</Button>
        <Input aria-label="搜索项目与会话" placeholder="搜索项目与会话" value={search} onChange={event => onSearchChange(event.target.value)} className="h-8 text-xs" />
      </div>
      <ScrollArea className="min-h-0 min-w-0 flex-1">
        <ul className="min-w-0 space-y-1 overflow-x-hidden p-2" aria-label="项目列表">
          {!groups.length && <li className="text-muted-foreground px-2 py-4 text-center text-xs">{search.trim() ? "没有匹配的项目或会话" : "尚无项目"}</li>}
          {groups.map(({ project, threads }) => <ProjectThreadGroup key={project.id} project={project} threads={threads}
            selected={selectedId === project.id} selectedThreadId={selectedThreadId} searching={!!search.trim()}
            loading={loadingProjects.includes(project.id)} error={errors[project.id]}
            onSelect={() => onSelect(project.id)} onSelectThread={threadId => onSelectThread(project.id, threadId)}
            onCreateThread={() => onCreateThread(project.id)} onRenameThread={(threadId, title) => onRenameThread(project.id, threadId, title)} />)}
        </ul>
      </ScrollArea>
    </div>
  );
}
