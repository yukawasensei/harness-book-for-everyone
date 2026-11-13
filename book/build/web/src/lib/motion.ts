import type { Transition } from "motion";

// Seconds in Motion; kept in sync with globals.css by rp-foundation.test.tsx.
export const fast = { type: "spring", duration: 0.08, bounce: 0 } as const satisfies Transition;
export const moderate = { type: "spring", duration: 0.16, bounce: 0 } as const satisfies Transition;
export const slow = { type: "spring", duration: 0.24, bounce: 0.12 } as const satisfies Transition;
export const fastExit = { type: "spring", duration: 0.06, bounce: 0 } as const satisfies Transition;
export const moderateExit = { type: "spring", duration: 0.12, bounce: 0 } as const satisfies Transition;
export const slowExit = { type: "spring", duration: 0.16, bounce: 0 } as const satisfies Transition;

export const fadeIn = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0, transition: fastExit },
  transition: fast,
};
export const fadeInUp = {
  initial: { opacity: 0, y: 4 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 4, transition: moderateExit },
  transition: moderate,
};
export const expandHeight = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: "auto" },
  exit: { opacity: 0, height: 0, transition: moderateExit },
  transition: moderate,
};

const presets = { fadeIn, fadeInUp, expandHeight };
const reduced = { ...fadeIn, transition: moderate, exit: { opacity: 0, transition: moderateExit } };
const reducedPresets = { fadeIn, fadeInUp: reduced, expandHeight: reduced };

/** MotionConfig removes transforms, but height needs an explicit opacity-only preset. */
export function motionPresets(reducedMotion: false): typeof presets;
export function motionPresets(reducedMotion: true): typeof reducedPresets;
export function motionPresets(reducedMotion: boolean): typeof presets | typeof reducedPresets;
export function motionPresets(reducedMotion: boolean) {
  return reducedMotion ? reducedPresets : presets;
}

