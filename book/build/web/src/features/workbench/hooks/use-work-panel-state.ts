import { useEffect, useMemo, useRef, useState } from "react";
import type { WorkspaceDiffVersion } from "@server/protocol";
import type { FileDraft } from "../components/FilePane";
import {
  closeTab,
  EMPTY_FILE_TABS,
  focusTab,
  openTab,
  renameTabPath,
  setTabMode,
  type FileTabMode,
  type FileTabsState,
} from "../lib/file-tabs";
import { subscribeOpenFileTab } from "../lib/open-file-tab";
import {
  isTreeOverlayMode,
  resolveTreeOpenOnLayoutChange,
  WORK_PANEL_INLINE_TREE_MIN_WIDTH,
} from "../lib/tree-layout";

export function useWorkPanelState(projectId: string) {
  const containerRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLElement>(null);
  const treeToggleRef = useRef<HTMLButtonElement>(null);
  const [containerWidth, setContainerWidth] = useState(800);
  const [treeOpen, setTreeOpen] = useState(true);
  const [search, setSearch] = useState("");
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(() => new Set(["script", "bible", "board"]));
  const [tabsState, setTabsState] = useState<FileTabsState>(EMPTY_FILE_TABS);
  const [drafts, setDrafts] = useState<Record<string, FileDraft>>({});
  const [confirmClosePath, setConfirmClosePath] = useState<string | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    setContainerWidth(Math.floor(el.getBoundingClientRect().width) || 800);
    const ro = new ResizeObserver(entries => {
      if (entries[0]) setContainerWidth(Math.floor(entries[0].contentRect.width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    return subscribeOpenFileTab(projectId, req => {
      setTabsState(prev =>
        openTab(prev, { path: req.path, mode: req.mode, diffBase: req.base, diffTarget: req.target }),
      );
    });
  }, [projectId]);

  const dirtyPaths = useMemo(() => new Set(Object.keys(drafts)), [drafts]);
  const hasOpenTabs = tabsState.tabs.length > 0;
  const overlayMode = isTreeOverlayMode(containerWidth, hasOpenTabs);
  const inlineTree = !overlayMode;

  const prevOverlayRef = useRef(overlayMode);
  useEffect(() => {
    const prevOverlay = prevOverlayRef.current;
    prevOverlayRef.current = overlayMode;
    setTreeOpen(prev => resolveTreeOpenOnLayoutChange(prev, prevOverlay, overlayMode));
  }, [overlayMode]);

  useEffect(() => {
    if (!treeOpen || inlineTree || typeof document === "undefined") return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (overlayRef.current?.contains(target)) return;
      if (treeToggleRef.current?.contains(target)) return;
      if (
        target instanceof Element &&
        target.closest("[data-radix-popper-content-wrapper], [role='dialog'], [role='alertdialog']")
      ) {
        return;
      }
      setTreeOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [treeOpen, inlineTree]);

  const openFile = (
    path: string,
    mode?: FileTabMode,
    diff?: { base?: WorkspaceDiffVersion; target?: WorkspaceDiffVersion },
  ) => {
    setTabsState(prev => openTab(prev, { path, mode, diffBase: diff?.base, diffTarget: diff?.target }));
    if (containerWidth < WORK_PANEL_INLINE_TREE_MIN_WIDTH) setTreeOpen(false);
  };

  const requestCloseTab = (path: string) => {
    if (dirtyPaths.has(path)) { setConfirmClosePath(path); return; }
    setTabsState(prev => closeTab(prev, path));
  };

  const forceCloseTab = (path: string) => {
    setTabsState(prev => closeTab(prev, path));
    setDrafts(prev => {
      if (!prev[path]) return prev;
      const next = { ...prev };
      delete next[path];
      return next;
    });
  };

  const moveTabAndDraft = (from: string, to: string) => {
    setTabsState(prev => renameTabPath(prev, from, to));
    setDrafts(prev => {
      if (!prev[from]) return prev;
      const next = { ...prev, [to]: prev[from]! };
      delete next[from];
      return next;
    });
  };

  const toggleDir = (dir: string) => {
    setExpandedDirs(prev => {
      const next = new Set(prev);
      if (next.has(dir)) next.delete(dir); else next.add(dir);
      return next;
    });
  };

  return {
    containerRef,
    overlayRef,
    treeToggleRef,
    inlineTree,
    treeOpen,
    setTreeOpen,
    search,
    setSearch,
    expandedDirs,
    toggleDir,
    tabsState,
    dirtyPaths,
    drafts,
    setDraft: (path: string, content: string, baseHash: string | null) =>
      setDrafts(prev => ({ ...prev, [path]: { content, baseHash } })),
    clearDraft: (path: string) =>
      setDrafts(prev => { const next = { ...prev }; delete next[path]; return next; }),
    confirmClosePath,
    setConfirmClosePath,
    openFile,
    focusTab: (path: string) => setTabsState(prev => focusTab(prev, path)),
    setTabMode: (path: string, mode: FileTabMode, diff?: { base?: WorkspaceDiffVersion; target?: WorkspaceDiffVersion }) =>
      setTabsState(prev => setTabMode(prev, path, mode, diff)),
    requestCloseTab,
    forceCloseTab,
    moveTabAndDraft,
  };
}
