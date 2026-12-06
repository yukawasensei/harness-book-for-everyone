import { useEffect, useMemo, type RefObject } from "react";
import { animate, useReducedMotion } from "motion/react";
import { moderate, moderateExit } from "@/lib/motion";

type PanelFrames = { flexGrow: string[] } | { opacity: number[] };

function createPanelMotion(readPanels: () => HTMLElement[], reducedMotion: boolean) {
  let frame: number | null = null;
  let animations: { complete: () => void }[] = [];

  function stop() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    animations.forEach(animation => animation.complete());
    animations = [];
  }

  function prepare(closing: boolean, enabled = true) {
    stop();
    if (!enabled) return;
    const panels = readPanels();
    const before = panels.map(panel => panel.style.flexGrow);
    frame = requestAnimationFrame(() => {
      frame = null;
      animations = panels.flatMap((panel, index) => {
        const target = panel.style.flexGrow;
        if (!before[index] || !target || before[index] === target) return [];
        const transition = closing ? moderateExit : moderate;
        if (reducedMotion) {
          return Number(target) > Number(before[index])
            ? [animate(panel, { opacity: [0, 1] } as PanelFrames, transition)]
            : [];
        }
        return [animate(panel, { flexGrow: [before[index]!, target] } as PanelFrames, transition)];
      });
    });
  }

  return { prepare, stop };
}

export function usePanelMotion(containerRef: RefObject<HTMLElement | null>) {
  const reducedMotion = useReducedMotion() !== false;
  const controller = useMemo(
    () =>
      createPanelMotion(() => {
        const group = containerRef.current?.querySelector('[data-slot="resizable-panel-group"]');
        return Array.from(group?.querySelectorAll<HTMLElement>(":scope > [data-panel]") ?? []);
      }, reducedMotion),
    [containerRef, reducedMotion],
  );
  useEffect(() => controller.stop, [controller]);
  return controller;
}
