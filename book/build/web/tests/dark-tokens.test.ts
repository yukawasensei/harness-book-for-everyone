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

test("D 版亮暗表面为冷调石墨灰，正文与次要文字保持层级", () => {
  for (const [actual, expected] of [
    [light, { "--background": "#eceef1", "--sidebar": "#e5e8ec", "--chat": "#f4f5f7", "--desk": "#e2e5ea", "--paper": "#fcfdff", "--paper-card": "#f5f7fa", "--foreground": "#181b20", "--muted-foreground": "#606774" }],
    [dark, { "--background": "#16181d", "--sidebar": "#13151a", "--chat": "#1a1d23", "--desk": "#121418", "--paper": "#1e2128", "--paper-card": "#252932", "--foreground": "#eceff4", "--muted-foreground": "#8b93a1" }],
  ] as const) {
    for (const [key, value] of Object.entries(expected)) assert.equal(actual[key], value, key);
  }
  // 系统暗色偏好与显式 .dark 必须得到同一套值。
  const autoDark = tokens(css.match(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root\s*\{([^}]+)\}/s)![1]);
  assert.deepEqual(autoDark, dark);
});

test("D 版主按钮与状态颜色均有亮暗两套定义", () => {
  assert.equal(light["--primary"], "#2b4c7e");
  assert.equal(light["--primary-hover"], "#223d66");
  assert.equal(dark["--primary"], "#6b93ce");
  assert.equal(dark["--primary-hover"], "#7ea3d8");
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


test("亮色辅助文字在全部常用底色上达到 AA 4.5:1，且为固定色相路径的最浅通过档", () => {
  const textLuminance = luminance(light["--muted-foreground"]);
  for (const surface of ["--paper", "--paper-card", "--chat", "--sidebar", "--desk", "--background", "--card", "--popover", "--muted", "--secondary"]) {
    const ratio = (luminance(light[surface]) + 0.05) / (textLuminance + 0.05);
    assert.ok(ratio >= 4.5, `亮色辅助文字 on ${surface}: ${ratio.toFixed(4)}:1`);
  }
  // 沿原色 #6e7785 的固定 HSL 色相/饱和度路径，下一档更浅的 8-bit 色为 #606874。
  // 按未四舍五入的比值校验，避免 4.49 被显示成 4.5 后误判达标。
  const nextLighter = luminance("#606874");
  assert.ok(textLuminance < nextLighter);
  assert.ok((luminance(light["--desk"]) + 0.05) / (nextLighter + 0.05) < 4.5);
});
