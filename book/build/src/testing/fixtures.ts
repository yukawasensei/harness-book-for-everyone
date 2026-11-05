import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { type Artifacts, type Stage } from "../contracts/index.js";
import { ProjectStore } from "../project/store.js";

export const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export function sample<S extends Stage>(stage: S): Artifacts[S] {
  return JSON.parse(readFileSync(join(packageRoot, "examples/sample-project", `${stage}.json`), "utf8"));
}

/** 测试只在本包已忽略的 projects/ 内创建和清理自己生成的夹具。 */
export function fixture(options: { skipDirections?: boolean } = {}) {
  mkdirSync(join(packageRoot, "projects"), { recursive: true });
  const dir = mkdtempSync(join(packageRoot, "projects", ".test-"));
  const store = new ProjectStore(dir);
  const project = store.create("离线测试短片");
  // 旧结构回归已有明确故事输入，显式跳过方向；方向门禁测试使用 skipDirections: false。
  if (options.skipDirections !== false) store.selectDirection(project.id, { skip: true });
  return { dir, store, project: store.load(project.id), cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}
