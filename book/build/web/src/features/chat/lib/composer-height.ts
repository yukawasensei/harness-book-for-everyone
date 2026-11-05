export const COMPOSER_MIN_HEIGHT = 56; // 3.5rem 起始高度（约 2 行）
export const COMPOSER_MAX_HEIGHT = 168; // 10.5rem 上限高度（约 8 行）

/**
 * 纯计算函数：根据内容 scrollHeight、基准高度与上限行高计算输入框自适应高度。
 * 默认起始高度约 56px（两行起步，3.5rem），约 8 行（168px，10.5rem）后限制高度并开启内部滚动。
 */
export function calculateComposerHeight(
  scrollHeight: number,
  minHeight = COMPOSER_MIN_HEIGHT,
  maxHeight = COMPOSER_MAX_HEIGHT,
): { height: number; overflowY: "hidden" | "auto" } {
  if (scrollHeight <= 0) {
    return { height: minHeight, overflowY: "hidden" };
  }
  const height = Math.min(Math.max(scrollHeight, minHeight), maxHeight);
  return {
    height,
    overflowY: scrollHeight > maxHeight ? "auto" : "hidden",
  };
}
