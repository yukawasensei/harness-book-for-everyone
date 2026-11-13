import { useEffect, useMemo, type RefObject } from "react";
import { useReducedMotion } from "motion/react";
import { createPanelMotion } from "../lib/panel-motion";

export function usePanelMotion(containerRef: RefObject<HTMLElement | null>) {
  const reducedMotion = useReducedMotion() !== false;
  const controller = useMemo(() => createPanelMotion(() => {
    const group = containerRef.current?.querySelector('[data-slot="resizable-panel-group"]');
    return Array.from(group?.querySelectorAll<HTMLElement>(":scope > [data-panel]") ?? []);
  }, reducedMotion), [containerRef, reducedMotion]);
  useEffect(() => controller.stop, [controller]);
  return controller;
}
