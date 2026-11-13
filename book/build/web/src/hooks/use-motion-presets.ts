import { useReducedMotion } from "motion/react";
import { motionPresets } from "@/lib/motion";

/** Spread a preset onto motion elements; keep keyboard/high-frequency actions instant. */
export function useMotionPresets() {
  // Default to opacity-only until the user's preference is known.
  return motionPresets(useReducedMotion() !== false);
}
