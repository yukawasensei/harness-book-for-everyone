import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles/globals.css", import.meta.url), "utf8");
const tokens = (block: string) => Object.fromEntries([...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, key, value]) => [key, value.trim().replace(/\s+/g, " ")]));
const light = tokens(css.match(/:root\s*\{([^}]+)\}/s)![1]);
const dark = tokens(css.match(/:root\.dark[^{]*\{([^}]+)\}/s)![1]);

const luminance = (hex: string) => {
  assert.match(hex ?? "", /^#[a-f0-9]{6}$/i, "文字和纸面应解析为不透明色值");
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
};

test("R4 亮暗表面为中性石墨灰（无蓝色偏移），正文与次要文字保持层级", () => {
  for (const [actual, expected] of [
    [light, { "--background": "#ededed", "--sidebar": "#e8e8e8", "--chat": "#f5f5f5", "--desk": "#e4e4e4", "--paper": "#fcfcfc", "--paper-card": "#f6f6f6", "--foreground": "#1a1a1a", "--muted-foreground": "#626262" }],
    [dark, { "--background": "#171717", "--sidebar": "#141414", "--chat": "#1b1b1b", "--desk": "#121212", "--paper": "#202020", "--paper-card": "#262626", "--foreground": "#ededed", "--muted-foreground": "#8f8f8f" }],
  ] as const) {
    for (const [key, value] of Object.entries(expected)) assert.equal(actual[key], value, key);
  }
  // 系统暗色偏好与显式 .dark 必须得到同一套值。
  const autoDark = tokens(css.match(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root\s*\{([^}]+)\}/s)![1]);
  assert.deepEqual(autoDark, dark);
});

test("R4 主按钮为纯中性石墨灰（R=G=B），状态颜色均有亮暗两套定义", () => {
  assert.equal(light["--primary"], "#2b2b2b");
  assert.equal(light["--primary-hover"], "#1f1f1f");
  assert.equal(light["--ring"], "#2b2b2b");
  assert.equal(dark["--primary"], "#e5e5e5");
  assert.equal(dark["--primary-hover"], "#f2f2f2");
  assert.equal(dark["--ring"], "#e5e5e5");
  for (const hex of [light["--primary"], light["--ring"], light["--running-text"], dark["--primary"], dark["--ring"], dark["--running-text"]]) {
    assert.equal(hex.slice(1, 3), hex.slice(3, 5), `${hex} R=G`);
    assert.equal(hex.slice(3, 5), hex.slice(5, 7), `${hex} G=B`);
  }
  // 暗色成功/采用色收拢为中性灰绿（B <= R+3，G 略高）
  assert.equal(dark["--success-text"], "#8fa392");
  assert.equal(dark["--adopted-text"], "#8fa392");
  assert.equal(dark["--success"], "#6b7d6d");
  for (const hex of [dark["--success-text"], dark["--success"]]) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    assert.ok(b <= r + 3, `${hex} B<=R+3`);
    assert.ok(g > r, `${hex} G>R`);
  }
  for (const palette of [light, dark]) {
    for (const state of ["adopted", "pending", "running", "error"]) {
      for (const part of ["text", "subtle", "border"]) assert.ok(palette[`--${state}-${part}`]);
    }
  }
});


test("暗色纸面及纸面卡片上的三档文字达到 AA 4.5:1", () => {
  for (const surface of ["--paper", "--paper-card"]) {
    for (const text of ["--foreground", "--secondary-foreground", "--muted-foreground"]) {
      const ratio = (luminance(dark[text]) + 0.05) / (luminance(dark[surface]) + 0.05);
      assert.ok(ratio >= 4.5, `${text} on ${surface}: ${ratio.toFixed(2)}:1`);
    }
  }
});


test("亮色辅助文字在全部常用底色上达到 AA 4.5:1", () => {
  const textLuminance = luminance(light["--muted-foreground"]);
  for (const surface of ["--paper", "--paper-card", "--chat", "--sidebar", "--desk", "--background", "--card", "--popover", "--muted", "--secondary"]) {
    const ratio = (luminance(light[surface]) + 0.05) / (textLuminance + 0.05);
    assert.ok(ratio >= 4.5, `亮色辅助文字 on ${surface}: ${ratio.toFixed(4)}:1`);
  }
});
