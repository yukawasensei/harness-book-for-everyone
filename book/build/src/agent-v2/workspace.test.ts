import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { SettingsManager } from "@earendil-works/pi-coding-agent";
import { compactionForWindow } from "./session.js";
import { Workspace } from "./workspace.js";

function fixture(t: TestContext) {
  const parent = mkdtempSync(join(process.cwd(), ".agent-v2-test-"));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const root = join(parent, "workspace");
  mkdirSync(root);
  return { workspace: new Workspace(root), root, parent };
}

test("compacts 32K sessions earlier while retaining the SDK defaults for 128K", () => {
  const settings = (contextWindow: number) => SettingsManager.inMemory({
    compaction: compactionForWindow(contextWindow),
  }).getCompactionSettings();
  assert.deepEqual(settings(32_768), { enabled: true, reserveTokens: 20_480, keepRecentTokens: 4_096 });
  assert.deepEqual(settings(131_072), { enabled: true, reserveTokens: 16_384, keepRecentTokens: 20_000 });
});

test("reads, edits, lists and searches files under the workspace", t => {
  const { workspace } = fixture(t);
  workspace.write("script/S01.md", "林宁上车。\n**林宁**：走吧。\n");
  assert.equal(workspace.edit("script/S01.md", "林宁", "叶琴", true), 2);
  assert.equal(workspace.read("./script/S01.md"), "叶琴上车。\n**叶琴**：走吧。\n");
  assert.deepEqual(workspace.list("script"), [{ name: "S01.md", kind: "file" }]);
  assert.deepEqual(workspace.search(".", "走吧"), [{ path: "script/S01.md", line: 2, text: "**叶琴**：走吧。" }]);
  assert.deepEqual(workspace.search("script/S01.md", "走吧"), [{ path: "script/S01.md", line: 2, text: "**叶琴**：走吧。" }]);
});

test("rejects out-of-workspace paths, symlinks and protected writes", t => {
  const { workspace, root, parent } = fixture(t);
  writeFileSync(join(parent, "outside.md"), "outside");
  symlinkSync(parent, join(root, "linked"));
  assert.throws(() => workspace.read("../outside.md"), /path_denied/);
  assert.throws(() => workspace.read(join(parent, "outside.md")), /path_denied/);
  assert.throws(() => workspace.read("linked/outside.md"), /path_denied/);
  assert.throws(() => workspace.write("linked/new.md", "test"), /path_denied/);
  assert.throws(() => workspace.write(".reelloom/state.md", "test"), /path_denied/);
  assert.throws(() => workspace.write("board/./compiled/storyboard.md", "test"), /path_denied/);
  assert.throws(() => workspace.write("skills/board/SKILL.md", "test"), /path_denied/);
  workspace.writeCompiled("由程序生成。");
  assert.equal(workspace.read("board/compiled/storyboard.md"), "由程序生成。");
  assert.throws(() => workspace.edit("board/compiled/storyboard.md", "程序", "模型", true), /path_denied/);
});

test("reports every ambiguous edit with line numbers and local text", t => {
  const { workspace } = fixture(t);
  const text = "林宁进站。林宁招手。\n空站台。\n**林宁**：走吧。\n";
  workspace.write("script/S01.md", text);
  assert.throws(() => workspace.edit("script/S01.md", "林宁", "叶琴", false), error => {
    assert.ok(error instanceof Error);
    assert.equal((error.message.match(/第 1 行/g) ?? []).length, 2);
    assert.match(error.message, /第 3 行.*走吧/);
    assert.match(error.message, /replace_all: true/);
    return true;
  });
  assert.equal(workspace.read("script/S01.md"), text);
  assert.equal(workspace.edit("script/S01.md", "林宁", "叶琴", true), 3);
});

test("reads inclusive line ranges and bounds long tool results", t => {
  const { workspace } = fixture(t);
  workspace.write("story.md", "第一行\r\n第二行\r\n第三行\r\n");
  assert.match(workspace.readRange("story.md", 2, 2), /第 2–2 行，共 3 行/);
  assert.match(workspace.readRange("story.md", 2, 2), /第二行/);
  assert.doesNotMatch(workspace.readRange("story.md", 2, 2), /第一行|第三行/);
  assert.throws(() => workspace.readRange("story.md", 3, 1), /行号/);
  workspace.write("story.md", "长".repeat(9000) + "\n下一行。");
  const output = workspace.readRange("story.md");
  assert.ok(output.length < 5000);
  assert.match(output, /截断.*search_files/s);
  assert.match(workspace.readRange("story.md", 2, 2), /下一行/);
});
