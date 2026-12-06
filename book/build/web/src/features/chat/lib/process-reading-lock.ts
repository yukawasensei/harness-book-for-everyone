export function findScrollViewport(rootEl: HTMLElement): HTMLElement | null {
  const scroller = rootEl.closest<HTMLElement>('[data-slot="message-scroller-viewport"]');
  if (scroller) return scroller;
  let current = rootEl.parentElement;
  while (current) {
    const { overflowY } = window.getComputedStyle(current);
    if (overflowY === "auto" || overflowY === "scroll") return current;
    current = current.parentElement;
  }
  return null;
}

export function revealProcessDetails(rootEl: HTMLElement): void {
  const viewport = findScrollViewport(rootEl);
  if (!viewport) return;
  const line = rootEl.getBoundingClientRect();
  const visible = viewport.getBoundingClientRect();
  if (line.bottom > visible.bottom && line.top > visible.top) {
    viewport.scrollTop += line.top - visible.top;
  }
}

export function hasFocusInside(
  rootEl: HTMLElement,
  focusTarget: Node | null = document.activeElement,
): boolean {
  return Boolean(focusTarget && rootEl.contains(focusTarget));
}

export function hasSelectionInside(rootEl: HTMLElement): boolean {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return false;
  if (
    (selection.anchorNode && rootEl.contains(selection.anchorNode)) ||
    (selection.focusNode && rootEl.contains(selection.focusNode))
  ) {
    return true;
  }
  return typeof selection.containsNode === "function" && selection.containsNode(rootEl, true);
}

export function hasViewportReadingLock(rootEl: HTMLElement): boolean {
  const viewport = findScrollViewport(rootEl);
  if (!viewport) return false;
  const viewRect = viewport.getBoundingClientRect();
  const groupRect = rootEl.getBoundingClientRect();
  if (viewRect.height <= 0 || groupRect.height <= 0) return false;
  const distanceFromBottom = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
  if (distanceFromBottom > 24) return true;
  return groupRect.top < viewRect.top && groupRect.bottom > viewRect.top;
}

/** 参照 Hachi Bot AgentProcessLine：用户正在聚焦、框选文字或回看历史时，锁定展开不自动折叠。 */
export function shouldDeferProcessCollapse(
  rootEl: HTMLElement,
  focusTarget: Node | null = document.activeElement,
): boolean {
  return hasFocusInside(rootEl, focusTarget)
    || hasSelectionInside(rootEl)
    || hasViewportReadingLock(rootEl);
}

export function resolveProcessOpenState(opts: {
  preference: boolean | undefined;
  active: boolean;
  settledOpen: boolean;
  waitingForInput?: boolean;
}): boolean {
  if (opts.preference !== undefined) return opts.preference;
  return !opts.waitingForInput && (opts.active || opts.settledOpen);
}
