import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "../src/components/ui/button.js";
import { Badge } from "../src/components/ui/badge.js";
import { Input } from "../src/components/ui/input.js";
import { Textarea } from "../src/components/ui/textarea.js";
import { fast, moderate, slow, fastExit, moderateExit, slowExit, motionPresets } from "../src/lib/motion.js";

const read = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");

test("motion 三档及退出与 CSS token 一致", () => {
  const css = read("styles/globals.css");
  for (const [name, transition] of Object.entries({ fast, moderate, slow, "fast-exit": fastExit, "moderate-exit": moderateExit, "slow-exit": slowExit })) {
    const ms = Number(css.match(new RegExp(`--duration-${name}: (\\d+)ms;`))?.[1]);
    assert.equal(transition.duration * 1000, ms);
    assert.equal(transition.bounce, name === "slow" ? 0.12 : 0);
  }
  const normal = motionPresets(false);
  assert.equal(normal.fadeIn.initial.opacity, 0);
  assert.equal(normal.fadeInUp.initial.y, 4);
  assert.equal(normal.expandHeight.initial.height, 0);
  assert.equal(normal.expandHeight.animate.height, "auto");
  assert.deepEqual(normal.fadeInUp.transition, moderate);
  assert.deepEqual(normal.fadeInUp.exit.transition, moderateExit);
});

test("reduced-motion 只含透明度，应用根启用用户偏好", () => {
  for (const preset of Object.values(motionPresets(true))) {
    assert.deepEqual(Object.keys(preset.initial), ["opacity"]);
    assert.deepEqual(Object.keys(preset.animate), ["opacity"]);
    assert.deepEqual(Object.keys(preset.exit), ["opacity", "transition"]);
  }
  assert.match(read("main.tsx"), /<MotionConfig reducedMotion="user"/);
});

test("共享控件 13px 与密度 token", () => {
  for (const node of [<Button>提交</Button>, <Button size="sm">提交</Button>, <Badge>待审</Badge>, <Input />, <Textarea />]) {
    const html = renderToStaticMarkup(node);
    assert.match(html, /text-ui/);
    assert.doesNotMatch(html, /\btext-xs\b|\btext-sm\b/);
  }
  assert.match(renderToStaticMarkup(<Button />), /h-9/);
  assert.match(renderToStaticMarkup(<Button size="sm" />), /h-8/);
  assert.match(read("components/ui/dropdown-menu.tsx"), /min-h-list-row/);
  assert.match(read("components/ui/tooltip.tsx"), /text-ui/);
  assert.match(read("components/ui/tabs.tsx"), /py-1 text-ui/);
  const css = read("styles/globals.css");
  assert.match(css, /--text-sm--line-height: 1\.4375rem/);
  for (const token of ["list-row: 2rem", "delivery-row: 2.5rem", "panel: 1rem", "chat-item: 1.25rem"]) assert.ok(css.includes(`--spacing-${token}`));
});

test("图标全局描边 1.5，无结构字符与过小图标回潮", () => {
  assert.match(read("styles/globals.css"), /\.lucide\s*\{\s*stroke-width: 1\.5/);
  const walk = (dir: URL): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = new URL(entry.name + (entry.isDirectory() ? "/" : ""), dir);
      if (entry.isDirectory()) walk(path);
      else if (/\.tsx?$/.test(entry.name)) {
        const code = readFileSync(path, "utf8");
        assert.doesNotMatch(code, /[›▾▼●]|size-2\.5|AlertTriangle/, path.pathname);
        assert.doesNotMatch(code, />\s*×\s*</, path.pathname);
      }
    }
  };
  walk(new URL("../src/", import.meta.url));
});

test("状态 Badge 只引用语义前景、浅底和边框", () => {
  for (const variant of ["adopted", "pending", "running", "error"] as const) {
    const html = renderToStaticMarkup(<Badge variant={variant}>状态</Badge>);
    for (const token of [`text-${variant}-text`, `bg-${variant}-subtle`, `border-${variant}-border`]) {
      assert.ok(html.includes(token), `${variant}: ${token}`);
    }
    assert.doesNotMatch(html, /border-transparent|#[a-f0-9]{3,8}/i);
  }
});

test("四级表面、纸面与衬线字体接入 Tailwind", () => {
  const css = read("styles/globals.css");
  for (const token of ["surface-0", "surface-1", "surface-2", "surface-3", "bubble-user", "hairline", "paper", "paper-card", "desk", "chat", "primary-hover"]) {
    assert.ok(css.includes(`--color-${token}: var(--${token});`), token);
  }
  for (const state of ["adopted", "pending", "running", "error"]) {
    for (const part of ["text", "subtle", "border"]) {
      assert.ok(css.includes(`--color-${state}-${part}: var(--${state}-${part});`));
    }
  }
  assert.match(css, /--font-serif: "Noto Serif SC",[^;]*serif;/);
  assert.ok(css.includes("--font-serif: var(--font-serif);"));
  assert.ok(css.includes("--text-2xl: 1.625rem;"));
  const button = renderToStaticMarkup(<Button>提交</Button>);
  assert.match(button, /bg-primary text-primary-foreground/);
  assert.match(button, /hover:bg-primary-hover/);
});
