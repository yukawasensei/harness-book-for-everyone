import { spawnSync } from "node:child_process";

const [file, pattern] = process.argv.slice(2);
if (!file || !pattern || process.argv.length !== 4) {
  console.error("用法：npm run test:one -- <测试文件> '<测试名>'");
  process.exit(1);
}

const result = spawnSync("npx", [
  "--no-install", "tsx", "--tsconfig", "./web/tsconfig.json",
  "--import", "./scripts/register-web-aliases.mjs", "--test",
  "--test-name-pattern", pattern, file,
], { stdio: "inherit" });
if (result.error) console.error(result.error.message);
if (result.signal) process.kill(process.pid, result.signal);
else process.exit(result.status ?? 1);
