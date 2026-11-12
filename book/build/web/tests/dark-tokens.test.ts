import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

test("暗色模式次要文字与背景 Token 符合预期与层级关系", () => {
  const css = readFileSync(join(here, "../src/styles/globals.css"), "utf8");

  // 1. muted-foreground 取 0.66：与正文拉开层级，且对背景对比度仍 ≥ 4.5:1（U 轮实测约 6.05）
  assert.ok(
    css.includes("--muted-foreground: oklch(0.66 0.01 260);"),
    "暗色下 muted-foreground 须为 0.66",
  );

  // 2. secondary 与 muted 软化至 0.25，避免灰色按钮与容器底面突兀
  assert.ok(
    css.includes("--secondary: oklch(0.25 0.008 260);"),
    "暗色下 secondary 底色须为 0.25",
  );
  assert.ok(
    css.includes("--muted: oklch(0.25 0.008 260);"),
    "暗色下 muted 容器底色须为 0.25",
  );
  assert.ok(
    css.includes("--accent: oklch(0.28 0.01 260);"),
    "暗色下 accent 悬停底色须为 0.28",
  );

  // 3. 浅色模式保持不变
  assert.ok(
    css.includes("--muted-foreground: oklch(0.48 0.012 260);"),
    "亮色下 muted-foreground 保持原值",
  );
  assert.ok(
    css.includes("--secondary: oklch(0.95 0.004 260);"),
    "亮色下 secondary 保持原值",
  );
  assert.ok(
    css.includes("--muted: oklch(0.955 0.004 260);"),
    "亮色下 muted 保持原值",
  );

  // 4. 层级验证：正文 (0.92) > 次要 (0.66) > 禁用 (~0.50-0.55)
  const fgMatch = css.match(/--foreground:\s*oklch\(([\d.]+)/);
  const mutedMatch = css.match(/--muted-foreground:\s*oklch\(([\d.]+)/g);
  assert.ok(fgMatch && mutedMatch);
  const fgL = parseFloat(fgMatch[1]); // 0.24 in light, in dark 0.92
  assert.equal(fgL, 0.24);

  // 检查暗色块中的前景与次要文字亮度
  const darkMatches = css.match(/:root\.dark[^{]*\{([^}]+)\}/s);
  assert.ok(darkMatches);
  const darkContent = darkMatches[1];
  const darkFgMatch = darkContent.match(/--foreground:\s*oklch\(([\d.]+)/);
  const darkMutedMatch = darkContent.match(/--muted-foreground:\s*oklch\(([\d.]+)/);
  assert.ok(darkFgMatch && darkMutedMatch);
  const darkFgL = parseFloat(darkFgMatch[1]);
  const darkMutedL = parseFloat(darkMutedMatch[1]);

  assert.ok(
    darkFgL > darkMutedL,
    `正文亮度 (${darkFgL}) 必须高于次要文字亮度 (${darkMutedL})`,
  );
  assert.ok(
    darkMutedL > 0.65,
    `次要文字亮度 (${darkMutedL}) 必须足够明亮以满足暗色可读性`,
  );
  assert.ok(
    darkMutedL < darkFgL - 0.1,
    `次要文字与正文必须保留明显视觉阶度 (当前差值: ${darkFgL - darkMutedL})`,
  );
});
