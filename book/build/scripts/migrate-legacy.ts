import { resolve } from "node:path";
import { migrateLegacy } from "../src/agent-v2/migrate.js";

const [id, tenant, ...extra] = process.argv.slice(2);
try {
  if (!id || extra.length) throw new Error("用法：npm run migrate:legacy -- <project-id> [tenant-id]");
  console.log(JSON.stringify(migrateLegacy(resolve(import.meta.dirname, ".."), id, tenant), null, 2));
} catch (error) {
  console.error(error instanceof Error && !("code" in error) ? error.message : "读取或写入旧项目失败，请检查指定项目与目录权限");
  process.exitCode = 1;
}
