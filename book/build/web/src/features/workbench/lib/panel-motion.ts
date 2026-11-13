import { animate } from "motion/react";
import { moderate, moderateExit } from "@/lib/motion";

type PanelFrames = { flexGrow: string[] } | { opacity: number[] };
type Runtime = {
  requestFrame: (callback: () => void) => number;
  cancelFrame: (id: number) => void;
  animate: (panel: HTMLElement, frames: PanelFrames, transition: typeof moderate | typeof moderateExit) => { complete: () => void };
};
const runtime: Runtime = {
  requestFrame: callback => requestAnimationFrame(callback),
  cancelFrame: id => cancelAnimationFrame(id),
  animate: (panel, frames, transition) => animate(panel, frames, transition),
};

/** Animate committed flex weights; tween frames never become resizer state or saved widths. */
export function createPanelMotion(readPanels: () => HTMLElement[], reducedMotion: boolean, driver = runtime) {
  let frame: number | null = null;
  let animations: { complete: () => void }[] = [];
  function stop() {
    if (frame !== null) driver.cancelFrame(frame);
    frame = null;
    // Dragging and keyboard input resume from the actual layout immediately.
    animations.forEach(animation => animation.complete());
    animations = [];
  }
  function prepare(closing: boolean, enabled = true) {
    stop();
    if (!enabled) return;
    const panels = readPanels();
    const before = panels.map(panel => panel.style.flexGrow);
    frame = driver.requestFrame(() => {
      frame = null;
      animations = panels.flatMap((panel, index) => {
        const target = panel.style.flexGrow;
        if (!before[index] || !target || before[index] === target) return [];
        const transition = closing ? moderateExit : moderate;
        if (reducedMotion) {
          return Number(target) > Number(before[index])
            ? [driver.animate(panel, { opacity: [0, 1] }, transition)] : [];
        }
        return [driver.animate(panel, { flexGrow: [before[index]!, target] }, transition)];
      });
    });
  }
  return { prepare, stop };
}
