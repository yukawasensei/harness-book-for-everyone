import { useEffect, useRef, useState, type ReactNode } from "react";
import type { WorkspaceProject } from "@server/protocol";
import { useShellLayout } from "@/app/shell-layout";
import { AgentOrb } from "@/components/common/AgentOrb";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { displayProjectTitle } from "../lib/display-project-title";
import { collapsedRailProjects, filterProjects, projectAttention, projectMonogram } from "../lib/project-groups";
import { ProjectList } from "./ProjectList";

/** 左栏项目列表：按时间分组、运行/待处理标记、悬停菜单与收起态图标栏。 */
export function SessionList({
  projects,
  selectedId,
  onSelect,
  onCreate: _onCreate,
  onRename,
  onDelete,
  creating: _creating,
  searchOpen: searchOpenProp,
  onSearchOpenChange,
  searchQuery: searchQueryProp,
  onSearchQueryChange,
  runningIndicator,
}: {
  projects: readonly WorkspaceProject[];
  selectedId: string;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onRename?: (id: string, title: string) => Promise<void> | void;
  onDelete?: (id: string) => Promise<void> | void;
  creating?: boolean;
  searchOpen?: boolean;
  onSearchOpenChange?: (open: boolean) => void;
  searchQuery?: string;
  onSearchQueryChange?: (query: string) => void;
  runningIndicator?: ReactNode;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [uncontrolledQuery, setUncontrolledQuery] = useState("");
  const searchOpen = searchOpenProp ?? uncontrolledOpen;
  const search = searchQueryProp ?? uncontrolledQuery;
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const searchOpenPropRef = useRef(searchOpenProp);
  const searchQueryPropRef = useRef(searchQueryProp);
  const onSearchOpenChangeRef = useRef(onSearchOpenChange);
  const onSearchQueryChangeRef = useRef(onSearchQueryChange);
  searchOpenPropRef.current = searchOpenProp;
  searchQueryPropRef.current = searchQueryProp;
  onSearchOpenChangeRef.current = onSearchOpenChange;
  onSearchQueryChangeRef.current = onSearchQueryChange;

  function setSearchOpen(open: boolean) {
    if (searchOpenPropRef.current === undefined) setUncontrolledOpen(open);
    onSearchOpenChangeRef.current?.(open);
    if (!open) {
      if (searchQueryPropRef.current === undefined) setUncontrolledQuery("");
      onSearchQueryChangeRef.current?.("");
    }
  }

  const setSearch = (query: string) => {
    if (searchQueryProp === undefined) setUncontrolledQuery(query);
    onSearchQueryChange?.(query);
  };

  useEffect(() => {
    if (!searchOpen) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== inputRef.current) {
      returnFocusRef.current = active;
    }
    inputRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        const candidate = returnFocusRef.current;
        const target = (candidate && candidate.isConnected ? candidate : null)
          ?? document.querySelector<HTMLElement>('button[aria-label="搜索项目"]');
        returnFocusRef.current = null;
        setSearchOpen(false);
        target?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen]);

  const shell = useShellLayout();
  const filtered = filterProjects(projects, search);

  if (shell?.sessionsCollapsed) {
    const visibleProjects = collapsedRailProjects(filtered, selectedId, 5);
    return (
      <ScrollArea className="h-full min-h-0 w-full">
        <ul className="border-hairline mx-2 flex flex-col items-center gap-1.5 border-t py-2" aria-label="项目列表">
          {visibleProjects.map(project => {
            const title = displayProjectTitle(project.title || "未命名项目");
            const selected = selectedId === project.id;
            const initial = projectMonogram(title);
            const attention = projectAttention(project);
            return (
              <li key={project.id} data-project-id={project.id}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      data-project-item="true"
                      onClick={() => onSelect(project.id)}
                      aria-current={selected ? "page" : undefined}
                      aria-label={title}
                      className={cn(
                        "relative flex size-9 cursor-pointer items-center justify-center rounded-lg border text-sm leading-none transition-colors outline-none focus-visible:ring-1 focus-visible:ring-ring",
                        selected
                          ? "bg-surface-3 border-border text-foreground shadow-session-active font-semibold"
                          : "bg-surface-2/80 border-hairline text-secondary-foreground hover:bg-accent hover:border-border hover:text-foreground font-medium",
                      )}
                    >
                      {attention === "running" ? (
                        <AgentOrb size={14} aria-label="运行中" />
                      ) : (
                        <span>{initial}</span>
                      )}
                      {attention === "waiting" ? (
                        <span
                          aria-label="待处理"
                          className="bg-warning absolute top-1 right-1 size-1.5 rounded-full"
                        />
                      ) : null}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">{title}</TooltipContent>
                </Tooltip>
              </li>
            );
          })}
        </ul>
      </ScrollArea>
    );
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      {searchOpen ? (
        <div className="border-hairline border-b px-panel py-2">
          <Input
            ref={inputRef}
            aria-label="搜索项目"
            placeholder="搜索项目"
            value={search}
            onChange={event => setSearch(event.target.value)}
            className="bg-surface-2 border-border placeholder:text-muted-foreground text-ui h-8"
          />
        </div>
      ) : null}
      <ScrollArea className="min-h-0 flex-1">
        <ProjectList
          projects={filtered}
          selectedId={selectedId}
          onSelect={onSelect}
          onRename={onRename}
          onDelete={onDelete}
          runningIndicator={runningIndicator}
          empty={search.trim() ? "没有匹配的项目" : "尚无项目"}
        />
      </ScrollArea>
    </div>
  );
}
