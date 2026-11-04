import { useEffect } from "react";

/** 预览渲染后滚动到场次/设定/镜头锚点。 */
export function useScrollToAnchor(anchor: string | null | undefined, ready: boolean) {
  useEffect(() => {
    if (!anchor || !ready || typeof document === "undefined") return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(anchor)?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [anchor, ready]);
}
