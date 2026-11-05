import { useEffect, useRef, useState, useCallback, type CSSProperties } from "react";
import { cn } from "@/lib/utils";

export interface RectLike {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface HighlightBounds {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * 纯比较函数：判断两组几何边界四值是否相等。
 * 目标元素与上次相同且尺寸位置未变时跳过 setState，避免指针移动引发重复渲染。
 */
export function areBoundsEqual(a: HighlightBounds | null, b: HighlightBounds | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height;
}

/**
 * 纯计算函数：计算子项相对于容器的相对坐标与尺寸。
 * 导出以便单元测试与验证（可在无真实 DOM 场景独立测算）。
 */
export function computeHighlightBounds(
  itemRect: RectLike,
  containerRect: RectLike,
  scrollTop = 0,
  scrollLeft = 0,
): HighlightBounds {
  return {
    top: itemRect.top - containerRect.top + scrollTop,
    left: itemRect.left - containerRect.left + scrollLeft,
    width: itemRect.width,
    height: itemRect.height,
  };
}

export interface UseFollowHighlightOptions {
  selector?: string;
  disabled?: boolean;
}

/**
 * 列表跟随悬停 Hook：
 * 同一列表容器内一块共享轻 hover 背景随指针平滑移动，并在鼠标移出时快速淡出。
 */
export function useFollowHighlight<T extends HTMLElement = HTMLDivElement>(
  options: UseFollowHighlightOptions = {},
) {
  const { selector = '[data-follow-item="true"]', disabled = false } = options;
  const containerRef = useRef<T | null>(null);
  const hoveredElRef = useRef<HTMLElement | null>(null);
  const boundsRef = useRef<HighlightBounds | null>(null);
  const [activeBounds, setActiveBounds] = useState<HighlightBounds | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  const measureElement = useCallback((target: HTMLElement) => {
    const container = containerRef.current;
    if (!container) return;
    const itemRect = target.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const bounds = computeHighlightBounds(
      itemRect,
      containerRect,
      container.scrollTop,
      container.scrollLeft,
    );
    if (!areBoundsEqual(boundsRef.current, bounds)) {
      boundsRef.current = bounds;
      setActiveBounds(bounds);
    }
    setIsVisible(true);
  }, []);

  const onPointerMove = useCallback(
    (event: React.PointerEvent) => {
      if (disabled) return;
      const container = containerRef.current;
      if (!container) return;
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(selector);
      if (!target || !container.contains(target)) {
        hoveredElRef.current = null;
        boundsRef.current = null;
        setIsVisible(false);
        return;
      }
      // 目标元素未变且已有有效测量时跳过重复 setState，防止同一元素内移动引起重渲染
      if (target === hoveredElRef.current && boundsRef.current) {
        return;
      }
      hoveredElRef.current = target;
      measureElement(target);
    },
    [disabled, selector, measureElement],
  );

  const onPointerLeave = useCallback(() => {
    hoveredElRef.current = null;
    boundsRef.current = null;
    setIsVisible(false);
  }, []);

  // 展开、收起、筛选或容器尺寸变化时，若当前鼠标仍在某项上，重新测算位置
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;

    const update = () => {
      if (hoveredElRef.current && container.contains(hoveredElRef.current)) {
        measureElement(hoveredElRef.current);
      } else if (hoveredElRef.current && !container.contains(hoveredElRef.current)) {
        hoveredElRef.current = null;
        boundsRef.current = null;
        setIsVisible(false);
      }
    };

    const ro = new ResizeObserver(update);
    ro.observe(container);

    const onScroll = () => {
      if (hoveredElRef.current && container.contains(hoveredElRef.current)) {
        measureElement(hoveredElRef.current);
      }
    };
    container.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      ro.disconnect();
      container.removeEventListener("scroll", onScroll);
    };
  }, [measureElement]);

  // 为满足「不写 inline style、动态几何尺寸仅通过 CSS 变量传导」的约束，
  // 将测量的像素值写入 CSS 变量，供 Tailwind 类消费。
  const highlightStyle: CSSProperties = {
    "--highlight-y": `${activeBounds?.top ?? 0}px`,
    "--highlight-x": `${activeBounds?.left ?? 0}px`,
    "--highlight-w": `${activeBounds?.width ?? 0}px`,
    "--highlight-h": `${activeBounds?.height ?? 0}px`,
  } as CSSProperties;

  return {
    containerRef,
    onPointerMove,
    onPointerLeave,
    isVisible,
    activeBounds,
    highlightStyle,
  };
}

/**
 * 共享轻 hover 背景浮层：
 * 采用 pointer-events-none 彻底规避空隙点击代理，不拦截行内任何操作按钮。
 */
export function FollowHighlightOverlay({
  isVisible,
  style,
  className,
}: {
  isVisible: boolean;
  style: CSSProperties;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      tabIndex={-1}
      className={cn(
        "pointer-events-none absolute top-0 left-0 z-0 rounded-md bg-accent/50",
        "w-[var(--highlight-w,0px)] h-[var(--highlight-h,0px)]",
        "translate-x-[var(--highlight-x,0px)] translate-y-[var(--highlight-y,0px)]",
        "transition-[translate,width,height,opacity] ease-out-fluid",
        isVisible ? "duration-moderate opacity-100" : "duration-fast-exit opacity-0",
        className,
      )}
      style={style}
    />
  );
}
