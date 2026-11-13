import assert from "node:assert/strict";
import { test } from "node:test";
import { createPanelMotion } from "../src/features/workbench/lib/panel-motion.js";
import { moderate, moderateExit } from "../src/lib/motion.js";

function fixture(reduced = false) {
  const panels = [{ style: { flexGrow: "30" } }, { style: { flexGrow: "70" } }] as HTMLElement[];
  let frame: (() => void) | undefined;
  let completed = 0;
  const calls: { frames: object; transition: object }[] = [];
  const motion = createPanelMotion(() => panels, reduced, {
    requestFrame: callback => { frame = callback; return 1; },
    cancelFrame: () => { frame = undefined; },
    animate: (_panel, frames, transition) => {
      calls.push({ frames, transition });
      return { complete() { completed++; } };
    },
  });
  return { ...motion, panels, calls, tick: () => { frame?.(); frame = undefined; }, get completed() { return completed; } };
}

test("展开插值原始 flex-grow 到已提交布局，采用 moderate，不回写 resizer", () => {
  const f = fixture(); f.prepare(false);
  f.panels[0].style.flexGrow = "40"; f.panels[1].style.flexGrow = "60";
  f.tick();
  assert.deepEqual(f.calls, [
    { frames: { flexGrow: ["30", "40"] }, transition: moderate },
    { frames: { flexGrow: ["70", "60"] }, transition: moderate },
  ]);
  assert.equal(f.panels[0].style.flexGrow, "40");
  f.stop(); assert.equal(f.completed, 2);
});

test("退出用 moderateExit；拖动/键盘可取消待执行帧，键盘开关不插值", () => {
  const f = fixture(); f.prepare(true);
  f.panels[0].style.flexGrow = "0"; f.panels[1].style.flexGrow = "100";
  f.tick(); assert.equal(f.calls[0].transition, moderateExit);
  f.prepare(false); f.stop(); f.tick(); assert.equal(f.calls.length, 2);
  f.prepare(false, false); f.tick(); assert.equal(f.calls.length, 2);
});

test("reduced-motion 只淡入增大的栏，宽度立即完成；无布局变化不启动动画", () => {
  const f = fixture(true); f.prepare(false);
  f.panels[0].style.flexGrow = "40"; f.panels[1].style.flexGrow = "60";
  f.tick(); assert.deepEqual(f.calls, [{ frames: { opacity: [0, 1] }, transition: moderate }]);
  f.prepare(false); f.tick(); assert.equal(f.calls.length, 1);
});
