import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { ResizablePanelGroup, usePanelRef } from "@/components/ui/resizable";
import { usePanelMotion } from "./use-panel-motion";
import { planArtifactTreeExpand } from "../lib/tree-expand-plan";
import { loadTreePanel, saveTreePanel, TREE_PANEL_MIN_WIDTH } from "../lib/tree-panel-storage";

type LayoutChanged = NonNullable<ComponentProps<typeof ResizablePanelGroup>["onLayoutChanged"]>;
export function useArtifactTreePanel(projectId: string) {
  const [state, setState] = useState(() => loadTreePanel(projectId));
  const [contentWidth, setContentWidth] = useState(0);
  const contentRef = useRef<HTMLDivElement>(null);
  const treeRef = usePanelRef();
  const { prepare, stop: stopTransition } = usePanelMotion(contentRef);
  // Preserve the preferred width when the workbench is temporarily constrained.
  const animateTransitions = useRef(true);
  const preferredWidth = useRef(state.width);
  const presentation = planArtifactTreeExpand({ contentWidthPx: contentWidth });
  useEffect(() => { saveTreePanel(projectId, state); }, [projectId, state]);
  useEffect(() => {
    const element = contentRef.current;
    if (!element) return;
    setContentWidth(element.getBoundingClientRect().width);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(entries => {
      if (entries[0]) setContentWidth(entries[0].contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    treeRef.current?.resize(state.open && presentation === "inline" ? preferredWidth.current : 0);
  }, [state.open, presentation, treeRef]);
  const setTreeOpen = useCallback((open: boolean, animate = true) => {
    animateTransitions.current = animate;
    prepare(!open, animate);
    setState(previous => ({ ...previous, open }));
  }, [prepare]);
  const onLayoutChanged: LayoutChanged = useCallback((_layout, meta) => {
    if (!meta.isUserInteraction || presentation !== "inline") return;
    const size = Math.round(treeRef.current?.getSize().inPixels ?? 0);
    if (size >= TREE_PANEL_MIN_WIDTH) preferredWidth.current = size;
    setState(previous => ({ ...previous, open: size >= TREE_PANEL_MIN_WIDTH, width: preferredWidth.current }));
  }, [presentation, treeRef]);
  return { treeOpen: state.open, treeWidth: state.width, setTreeOpen, presentation,
    contentRef, treeRef, animateTransitions: animateTransitions.current, stopTransition, onLayoutChanged };
}
