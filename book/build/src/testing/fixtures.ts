import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { type Artifacts, type Stage } from "../contracts/index.js";

export const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export function sample<S extends Stage>(stage: S): Artifacts[S] {
  return JSON.parse(readFileSync(join(packageRoot, "examples/sample-project", `${stage}.json`), "utf8"));
}


/** 测试只清理本包 projects/ 下自己创建的目录。 */
export function fixture() {
  mkdirSync(join(packageRoot, "projects"), { recursive: true });
  const dir = mkdtempSync(join(packageRoot, "projects", ".test-"));
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}
