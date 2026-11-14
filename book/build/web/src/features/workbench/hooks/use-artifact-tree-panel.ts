import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import type { PanelImperativeHandle } from "react-resizable-panels";
import { ResizablePanelGroup, usePanelRef } from "@/components/ui/resizable";
import { usePanelMotion } from "./use-panel-motion";
import { planArtifactTreeExpand, type TreeExpandPlan } from "../lib/tree-expand-plan";
import {
  clampInlineTreeWidth,
  loadTreePanel,
  saveTreePanel,
  TREE_PANEL_MIN_WIDTH,
} from "../lib/tree-panel-storage";

type LayoutChanged = NonNullable<ComponentProps<typeof ResizablePanelGroup>["onLayoutChanged"]>;

const INTERACTIVE_TARGET_SELECTOR =
  "button, a[href], input, textarea, select, [contenteditable='true'], [tabindex]:not([tabindex='-1'])";
const PORTAL_TARGET_SELECTOR = "[data-radix-popper-content-wrapper], [role='dialog'], [role='alertdialog']";

function closestMatch(target: unknown, selector: string): boolean {
  if (!target || typeof target !== "object" || !("closest" in target)) return false;
  const fn = (target as { closest?: unknown }).closest;
  return typeof fn === "function" && Boolean((target as Element).closest(selector));
}

export function bindTreeOverlayDismiss(options: {
  doc: Pick<Document, "addEventListener" | "removeEventListener"> & { activeElement?: Element | null };
  getOverlay: () => { contains(node: Node | null): boolean } | null;
  getToggle: () => { contains(node: Node | null): boolean; focus(): void } | null;
  onClose: () => void;
  scheduleFrame?: (callback: () => void) => number;
  cancelFrame?: (id: number) => void;
}): () => void {
  let closed = false;
  let restoringFocus = false;
  let restoreFrame: number | null = null;
  const schedule = options.scheduleFrame ?? (typeof requestAnimationFrame === "function" ? requestAnimationFrame : undefined);
  const cancel = options.cancelFrame ?? (typeof cancelAnimationFrame === "function" ? cancelAnimationFrame : undefined);
  const restoreToggleFocus = () => {
    const toggle = options.getToggle();
    if (!toggle) return;
    if (!closestMatch(options.doc.activeElement, INTERACTIVE_TARGET_SELECTOR)) {
      toggle.focus();
    }
  };
  const close = (restoreFocus: boolean) => {
    if (closed) return;
    closed = true;
    restoringFocus = restoreFocus;
    options.onClose();
    if (restoreFocus) {
      options.getToggle()?.focus();
      // Browser mousedown default focus on <aside tabindex="-1"> runs right after pointerdown.
      if (schedule) {
        restoreFrame = schedule(() => {
          restoreFrame = null;
          restoreToggleFocus();
        });
      }
    }
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    event.preventDefault();
    close(true);
  };
  const onOutside = (event: Event) => {
    const target = event.target as Node | null;
    if (!target) return;
    if (options.getOverlay()?.contains(target) || options.getToggle()?.contains(target)) return;
    if (closestMatch(target, PORTAL_TARGET_SELECTOR)) return;
    close(!closestMatch(target, INTERACTIVE_TARGET_SELECTOR));
  };
  const onFocusIn = (event: FocusEvent) => {
    if (!restoringFocus) return;
    const target = event.target;
    if (options.getToggle()?.contains(target as Node | null)) return;
    if (!closestMatch(target, INTERACTIVE_TARGET_SELECTOR)) {
      options.getToggle()?.focus();
    } else {
      restoringFocus = false;
    }
  };
  options.doc.addEventListener("keydown", onKeyDown);
  options.doc.addEventListener("pointerdown", onOutside);
  options.doc.addEventListener("click", onOutside);
  options.doc.addEventListener("focusin", onFocusIn);
  return () => {
    options.doc.removeEventListener("keydown", onKeyDown);
    options.doc.removeEventListener("pointerdown", onOutside);
    options.doc.removeEventListener("click", onOutside);
    options.doc.removeEventListener("focusin", onFocusIn);
    if (restoreFrame !== null && cancel && !restoringFocus) cancel(restoreFrame);
  };
}

export function syncTreePanelLayout(options: {
  tree: Pick<PanelImperativeHandle, "resize" | "getSize" | "isCollapsed"> | null;
  open: boolean;
  presentation: TreeExpandPlan;
  preferredWidth: number;
  contentWidth: number;
}): void {
  const { tree, open, presentation, preferredWidth, contentWidth } = options;
  if (!tree) return;
  if (!open || presentation !== "inline") {
    if (!tree.isCollapsed()) tree.resize(0);
    return;
  }
  const target = clampInlineTreeWidth(preferredWidth, contentWidth);
  if (tree.isCollapsed() || Math.abs(Math.round(tree.getSize().inPixels) - target) > 1) {
    tree.resize(target);
  }
}

export function observeTreePanelWidth(
  element: { getBoundingClientRect(): { width: number } },
  onWidth: (width: number) => void,
  Observer: typeof ResizeObserver | undefined = typeof ResizeObserver === "undefined" ? undefined : ResizeObserver,
): () => void {
  const report = (rawWidth: number) => {
    onWidth(Math.floor(rawWidth));
  };
  report(element.getBoundingClientRect().width);
  if (!Observer) return () => {};
  const observer = new Observer(entries => {
    if (entries[0]) report(entries[0].contentRect.width);
  });
  observer.observe(element as Element);
  return () => observer.disconnect();
}

export function useArtifactTreePanel(projectId: string) {
  const [state, setState] = useState(() => loadTreePanel(projectId));
  const [contentWidth, setContentWidth] = useState(0);
  const contentRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const treeRef = usePanelRef();
  const { prepare, stop: stopTransition } = usePanelMotion(contentRef);
  // Preserve the preferred width when the workbench is temporarily constrained.
  const animateTransitions = useRef(true);
  const preferredWidth = useRef(state.width);
  const presentation = planArtifactTreeExpand({ contentWidthPx: contentWidth });
  useEffect(() => { saveTreePanel(projectId, state); }, [projectId, state]);
  useLayoutEffect(() => {
    const element = contentRef.current;
    if (!element) return;
    return observeTreePanelWidth(element, next => {
      setContentWidth(previous => (previous === next ? previous : next));
    });
  }, []);
  const syncPanel = useCallback(() => {
    syncTreePanelLayout({
      tree: treeRef.current,
      open: state.open,
      presentation,
      preferredWidth: preferredWidth.current,
      contentWidth,
    });
  }, [state.open, presentation, contentWidth, treeRef]);
  useLayoutEffect(() => {
    syncPanel();
  }, [syncPanel]);
  useEffect(() => {
    // Re-sync after react-resizable-panels commits constraint updates (e.g. overlay -> inline).
    syncPanel();
    if (!state.open || presentation !== "inline" || typeof requestAnimationFrame !== "function") return;
    const frame = requestAnimationFrame(syncPanel);
    return () => cancelAnimationFrame(frame);
  }, [syncPanel, state.open, presentation]);
  useEffect(() => {
    if (!state.open || presentation !== "overlay" || typeof document === "undefined") return;
    return bindTreeOverlayDismiss({
      doc: document,
      getOverlay: () => overlayRef.current,
      getToggle: () => toggleRef.current,
      onClose: () => {
        animateTransitions.current = true;
        setState(previous => (previous.open ? { ...previous, open: false } : previous));
      },
    });
  }, [state.open, presentation]);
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
    contentRef, overlayRef, toggleRef, treeRef, animateTransitions: animateTransitions.current, stopTransition, onLayoutChanged };
}
