import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { migrateLegacy } from "./agent-v2/migrate.js";
import { WorkspaceProjects } from "./agent-v2/project.js";
import { STAGES } from "./contracts/index.js";
import { fixture, sample } from "./testing/fixtures.js";

test("一次性迁移最新可读 JSON 稿并按原字节归档，重复运行保持工作区", t => {
  const f = fixture();
  t.after(f.cleanup);
  const root = join(f.dir, "projects", "old-project");
  mkdirSync(root, { recursive: true });
  const meta = { id: "old-project", title: "旧项目", format_version: 2,
    stages: Object.fromEntries(STAGES.map(stage => [stage, { versions: stage === "story" ? [1, 2] : [1] }])) };
  writeFileSync(join(root, "project.json"), JSON.stringify(meta) + "\n");
  for (const stage of STAGES) {
    const target = join(root, "artifacts", stage, "v1.json");
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, JSON.stringify(sample(stage)) + "\n");
  }
  writeFileSync(join(root, "artifacts/story/v2.json"), "断开的旧草稿\n");
  const migrated = migrateLegacy(f.dir, meta.id);
  assert.equal(migrated.already_migrated, false);
  assert.deepEqual(migrated.skipped, ["artifacts/story/v2.json"]);
  assert.equal(readFileSync(join(root, ".reelloom/legacy/project.json"), "utf8"), JSON.stringify(meta) + "\n");
  assert.equal(readFileSync(join(root, ".reelloom/legacy/artifacts/story/v2.json"), "utf8"), "断开的旧草稿\n");
  const project = new WorkspaceProjects(f.dir, String).get(meta.id);
  assert.match(project.file("story.md").content, new RegExp(sample("story").title));
  assert.match(project.exportBoard().content, /完整提示词/);
  assert.equal(migrateLegacy(f.dir, meta.id).already_migrated, true);
});
