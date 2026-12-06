import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

test("Composer 占位不用额外透明度压暗 muted-foreground", () => {
  const composer = readFileSync(
    join(here, "../src/features/chat/components/Composer.tsx"),
    "utf8",
  );

  assert.ok(
    composer.includes("placeholder:text-muted-foreground"),
    "Composer 占位须用完整 muted-foreground",
  );
  assert.ok(
    !composer.includes("placeholder:text-muted-foreground/"),
    "Composer 占位不得再叠透明度",
  );
});

test("Composer 使用简短默认占位文案", () => {
  const composer = readFileSync(join(here, "../src/features/chat/components/Composer.tsx"), "utf8");
  assert.ok(composer.includes("描述你的想法…"));
  assert.ok(!composer.includes("Enter 发送"));
});
