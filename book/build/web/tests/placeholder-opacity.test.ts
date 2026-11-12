import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

test("Composer 占位与方向卡箭头不用额外透明度压暗 muted-foreground", () => {
  const composer = readFileSync(
    join(here, "../src/features/chat/components/Composer.tsx"),
    "utf8",
  );
  const direction = readFileSync(
    join(here, "../src/features/chat/components/DirectionOptionItem.tsx"),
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
  assert.ok(
    direction.includes("text-muted-foreground shrink-0"),
    "方向卡箭头须用完整 muted-foreground",
  );
  assert.ok(
    !direction.includes("text-muted-foreground/"),
    "方向卡箭头不得再叠透明度",
  );
});


test("Composer 上下文和普通消息使用简短占位", () => {
  const composer = readFileSync(join(here, "../src/features/chat/components/Composer.tsx"), "utf8");
  assert.ok(composer.includes("说说修改意见…"));
  assert.ok(composer.includes("描述你的想法…"));
  assert.ok(!composer.includes("Enter 发送"));
});
