import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles/globals.css", import.meta.url), "utf8");
const tokens = (block: string) =>
  Object.fromEntries(
    [...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, key, value]) => [
      key,
      value.trim().replace(/\s+/g, " "),
    ]),
  );
const light = tokens(css.match(/:root\s*\{([^}]+)\}/s)![1]);
const dark = tokens(css.match(/:root\.dark[^{]*\{([^}]+)\}/s)![1]);

const luminance = (hex: string) => {
  assert.match(hex ?? "", /^#[a-f0-9]{6}$/i, "文字和纸面应解析为不透明色值");
  const rgb = [1, 3, 5]
    .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
};

test("亮暗四级冷中性表面与纸面 Token 完整声明且系统暗色与 .dark 一致", () => {
  for (const [actual, expected] of [
    [
      light,
      {
        "--surface-0": "#f7f8fa",
        "--surface-1": "#ffffff",
        "--surface-2": "#f4f5f7",
        "--surface-3": "#ffffff",
        "--background": "#f7f8fa",
        "--sidebar": "#f7f8fa",
        "--chat": "#ffffff",
        "--desk": "#f3f5f8",
        "--paper": "#fcfcfc",
        "--paper-card": "#f6f7f9",
        "--bubble-user": "#f0f1f4",
        "--foreground": "#14171f",
        "--muted-foreground": "#5c6370",
      },
    ],
    [
      dark,
      {
        "--surface-0": "#16181c",
        "--surface-1": "#131518",
        "--surface-2": "#1a1c20",
        "--surface-3": "#202227",
        "--background": "#131518",
        "--sidebar": "#16181c",
        "--chat": "#131518",
        "--desk": "#131518",
        "--paper": "#1c1e23",
        "--paper-card": "#23262c",
        "--bubble-user": "#23252a",
        "--foreground": "#eceef2",
        "--muted-foreground": "#9298a4",
      },
    ],
  ] as const) {
    for (const [key, value] of Object.entries(expected)) assert.equal(actual[key], value, key);
  }
  const autoDark = tokens(css.match(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root\s*\{([^}]+)\}/s)![1]);
  assert.deepEqual(autoDark, dark);
});

test("主按钮、发丝线与四套状态颜色均有亮暗两套定义", () => {
  assert.equal(light["--primary"], "#1c2028");
  assert.equal(light["--primary-hover"], "#11141a");
  assert.equal(dark["--primary"], "#e6e8ec");
  assert.equal(dark["--primary-hover"], "#f3f4f6");
  for (const palette of [light, dark]) {
    assert.ok(palette["--hairline"]);
    assert.ok(palette["--shadow-session-active"]);
    for (const state of ["adopted", "pending", "running", "error"]) {
      for (const part of ["text", "subtle", "border"]) assert.ok(palette[`--${state}-${part}`]);
    }
  }
});

test("暗色纸面、卡片与浮层上的三档文字达到 AA 4.5:1", () => {
  for (const surface of ["--paper", "--paper-card", "--surface-0", "--surface-2", "--surface-3", "--popover"]) {
    for (const text of ["--foreground", "--secondary-foreground", "--muted-foreground"]) {
      const ratio = (luminance(dark[text]) + 0.05) / (luminance(dark[surface]) + 0.05);
      assert.ok(ratio >= 4.5, `${text} on ${surface}: ${ratio.toFixed(2)}:1`);
    }
  }
});

test("亮色辅助文字在全部常用底色上达到 AA 4.5:1", () => {
  const textLuminance = luminance(light["--muted-foreground"]);
  for (const surface of [
    "--surface-0",
    "--surface-1",
    "--surface-2",
    "--surface-3",
    "--paper",
    "--paper-card",
    "--chat",
    "--sidebar",
    "--desk",
    "--bubble-user",
    "--background",
    "--card",
    "--popover",
  ]) {
    const ratio = (luminance(light[surface]) + 0.05) / (textLuminance + 0.05);
    assert.ok(ratio >= 4.5, `亮色辅助文字 on ${surface}: ${ratio.toFixed(4)}:1`);
  }
});
