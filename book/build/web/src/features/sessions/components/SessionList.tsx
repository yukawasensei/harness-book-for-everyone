import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { filterProjects } from "../lib/thread-list";
import { ProjectList } from "./ProjectList";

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
  runningIndicator,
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
  /** Visual slot shared by running rows; the row retains its accessible label. */
  runningIndicator?: ReactNode;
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

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      {searchOpen ? (
        <div className="border-border/70 border-b px-panel py-2">
          <Input
            ref={inputRef}
            aria-label="搜索项目"
            placeholder="搜索项目"
            value={search}
            onChange={event => setSearch(event.target.value)}
            className="bg-muted/40 border-border/60 placeholder:text-muted-foreground/70 h-8 text-ui"
          />
        </div>
      ) : null}
      <ScrollArea className="min-h-0 flex-1">
        <ProjectList projects={filtered} selectedId={selectedId} onSelect={onSelect}
          runningIndicator={runningIndicator} empty={search.trim() ? "没有匹配的项目" : "尚无项目"} />
      </ScrollArea>
    </div>
  );
}
