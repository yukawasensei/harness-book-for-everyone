import assert from "node:assert/strict";
import { test } from "node:test";
import { cn } from "../src/lib/utils";

test("自定义字号 text-ui / text-2xs 不会吞掉文字颜色类", () => {
  const merged = cn("bg-primary text-primary-foreground text-xs", "h-8 text-ui font-medium");
  assert.match(merged, /\btext-primary-foreground\b/);
  assert.match(merged, /\btext-ui\b/);
  assert.ok(!/\btext-xs\b/.test(merged), "text-ui 与 text-xs 同为字号，后者应被合并掉");
  const small = cn("text-muted-foreground text-2xs");
  assert.match(small, /\btext-muted-foreground\b/);
});
