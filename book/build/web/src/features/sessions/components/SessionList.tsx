import { useEffect, useRef, useState } from "react";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useFollowHighlight, FollowHighlightOverlay } from "@/hooks/use-follow-highlight";
import { filterProjects } from "../lib/thread-list";
import { ProjectThreadGroup } from "./ProjectThreadGroup";

/**
 * 左栏项目列表。
 * 搜索/新建大按钮已移到栏头图标：由 app 把 AppShell 的 onSearchProjects
 * 接到本组件的 searchOpen / onSearchOpenChange（打开为 true）；新建接到 onCreate。
 */
export function SessionList({
  projects,
  selectedId,
  onSelect,
  onCreate: _onCreate,
  creating: _creating,
  searchOpen: searchOpenProp,
  onSearchOpenChange,
  searchQuery: searchQueryProp,
  onSearchQueryChange,
}: {
  projects: ProjectDetail[];
  selectedId: string;
  onSelect: (id: string) => void;
  onCreate: () => void;
  creating?: boolean;
  /** 栏头搜索图标打开后为 true；不传则组件内自管。 */
  searchOpen?: boolean;
  onSearchOpenChange?: (open: boolean) => void;
  /** 可选受控搜索词（测试/外层同步）。 */
  searchQuery?: string;
  onSearchQueryChange?: (query: string) => void;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [uncontrolledQuery, setUncontrolledQuery] = useState("");
  const searchOpen = searchOpenProp ?? uncontrolledOpen;
  const search = searchQueryProp ?? uncontrolledQuery;
  const inputRef = useRef<HTMLInputElement>(null);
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
    inputRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setSearchOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen]);

  const filtered = filterProjects(projects, search);
  const { containerRef, onPointerMove, onPointerLeave, isVisible, highlightStyle } =
    useFollowHighlight<HTMLUListElement>({ selector: '[data-project-item="true"]' });

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      {searchOpen ? (
        <div className="border-border/70 border-b px-3 py-2">
          <Input
            ref={inputRef}
            aria-label="搜索项目"
            placeholder="搜索项目"
            value={search}
            onChange={event => setSearch(event.target.value)}
            className="bg-muted/40 border-border/60 placeholder:text-muted-foreground/70 h-7 text-xs"
          />
        </div>
      ) : null}
      <ScrollArea className="min-h-0 flex-1">
        <ul
          ref={containerRef}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          className="relative space-y-0.5 p-2"
          aria-label="项目列表"
        >
          <FollowHighlightOverlay isVisible={isVisible} style={highlightStyle} />
          {!filtered.length && (
            <li className="text-muted-foreground px-2 py-4 text-center text-xs">
              {search.trim() ? "没有匹配的项目" : "尚无项目"}
            </li>
          )}
          {filtered.map(project => (
            <ProjectThreadGroup key={project.id} project={project} selected={selectedId === project.id}
              onSelect={() => onSelect(project.id)} />
          ))}
        </ul>
      </ScrollArea>
    </div>
  );
}
