export interface ShortcutKeyEventLike {
  key: string;
  defaultPrevented?: boolean;
  isComposing?: boolean;
  repeat?: boolean;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  target?: EventTarget | null;
}

export function isEditableOrOverlayTarget(target: EventTarget | null | undefined): boolean {
  if (typeof HTMLElement === "undefined" || !(target instanceof HTMLElement)) return false;
  return Boolean(
    target.isContentEditable ||
      target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"]'),
  );
}

/** 将提问卡数字键 1-9 解析为 0-based 选项索引；在输入焦点、组合输入或修饰键下忽略。 */
export function resolveQuestionShortcutIndex(
  event: ShortcutKeyEventLike,
  optionCount: number,
): number | null {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.repeat ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    !/^[1-9]$/.test(event.key) ||
    isEditableOrOverlayTarget(event.target)
  ) {
    return null;
  }
  const index = Number(event.key) - 1;
  return index >= 0 && index < optionCount ? index : null;
}
