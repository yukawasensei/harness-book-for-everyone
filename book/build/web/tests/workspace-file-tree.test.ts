import assert from "node:assert/strict";
import { test } from "node:test";
import type { WorkspaceCheck, WorkspaceEntry, WorkspaceEvent } from "@server/protocol";
import {
  buildFileTree,
  collectDirectoryPaths,
  extractLatestRunChangedPaths,
  filterFileTree,
  validateWorkspacePath,
} from "@/features/workbench/lib/file-tree";

const okCheck: WorkspaceCheck = { status: "ok", issues: [] };
const warnCheck: WorkspaceCheck = {
  status: "warning",
  issues: [{ severity: "warning", path: "story.md", message: "偏短", hint: "适当补充" }],
};
const errCheck: WorkspaceCheck = {
  status: "error",
  issues: [{ severity: "error", path: "script/S02.md", line: 3, message: "缺少标题", hint: "补全 heading" }],
};

function fileEntry(
  path: string,
  overrides: Partial<{ read_only: boolean; check: WorkspaceCheck; stale: boolean; hash: string }> = {},
): WorkspaceEntry {
  return {
    kind: "file",
    path,
    hash: overrides.hash ?? "abc123",
    read_only: overrides.read_only ?? false,
    check: overrides.check ?? okCheck,
    stale: overrides.stale ?? false,
  };
}

test("buildFileTree 隐藏 .reelloom、标记只读、按目录优先数值排序并聚合状态", () => {
  const entries: WorkspaceEntry[] = [
    { kind: "directory", path: ".reelloom" },
    fileEntry(".reelloom/audit.jsonl"),
    fileEntry("board/S10.md"),
    fileEntry("board/S02.md"),
    fileEntry("board/compiled/storyboard.md", { stale: true }),
    fileEntry("script/S02.md", { check: errCheck }),
    fileEntry("story.md", { check: warnCheck }),
    fileEntry("brief.md"),
  ];

  const changed = new Set(["script/S02.md"]);
  const tree = buildFileTree(entries, changed);

  assert.deepEqual(
    tree.map(n => n.name),
    ["board", "script", "brief.md", "story.md"],
  );

  const board = tree[0]!;
  assert.equal(board.kind, "directory");
  assert.equal(board.hasStale, true);
  assert.deepEqual(
    board.children.map(c => c.name),
    ["compiled", "S02.md", "S10.md"],
  );

  const compiled = board.children[0]!;
  assert.equal(compiled.kind, "directory");
  assert.equal(compiled.readOnly, true);
  assert.equal(compiled.hasStale, true);
  assert.equal(compiled.children[0]!.readOnly, true);

  const script = tree[1]!;
  assert.equal(script.kind, "directory");
  assert.equal(script.hasError, true);
  assert.equal(script.hasAgentChange, true);
});

test("filterFileTree 搜索文件保留祖先目录，匹配目录保留其全部子树", () => {
  const tree = buildFileTree([
    fileEntry("script/S01.md"),
    fileEntry("script/S02.md"),
    fileEntry("bible/C01.md"),
    fileEntry("story.md"),
  ]);

  const byFile = filterFileTree(tree, "S02");
  assert.deepEqual(byFile.map(n => n.path), ["script"]);
  assert.equal(byFile[0]!.kind, "directory");
  assert.deepEqual(byFile[0]!.children.map(c => c.path), ["script/S02.md"]);
  assert.deepEqual(collectDirectoryPaths(byFile), ["script"]);

  const byDir = filterFileTree(tree, "bible");
  assert.deepEqual(byDir.map(n => n.path), ["bible"]);
  assert.equal(byDir[0]!.kind, "directory");
  assert.deepEqual(byDir[0]!.children.map(c => c.path), ["bible/C01.md"]);
});

test("extractLatestRunChangedPaths 只收集最新轮次 agent 改过的文件", () => {
  const events: WorkspaceEvent[] = [
    {
      seq: 1,
      at: "2026-01-01T00:00:00Z",
      type: "run_started",
      run_id: "r1",
      data: { message_id: "m1", model: "qwen" },
    },
    {
      seq: 2,
      at: "2026-01-01T00:00:01Z",
      type: "file_changed",
      run_id: "r1",
      data: { path: "story.md", before_hash: null, after_hash: "h1", actor: "agent", change_id: "c1" },
    },
    {
      seq: 3,
      at: "2026-01-01T00:00:02Z",
      type: "run_started",
      run_id: "r2",
      data: { message_id: "m2", model: "qwen" },
    },
    {
      seq: 4,
      at: "2026-01-01T00:00:03Z",
      type: "file_changed",
      run_id: "r2",
      data: { path: "script/S01.md", before_hash: null, after_hash: "h2", actor: "agent", change_id: "c2" },
    },
    {
      seq: 5,
      at: "2026-01-01T00:00:04Z",
      type: "file_changed",
      run_id: "r2",
      data: { path: "brief.md", before_hash: "h0", after_hash: "h3", actor: "user", change_id: "c3" },
    },
  ];

  const changed = extractLatestRunChangedPaths(events);
  assert.deepEqual([...changed], ["script/S01.md"]);
});

test("validateWorkspacePath 拦截越界、系统目录、只读产物目录和环境文件", () => {
  assert.ok(validateWorkspacePath(""));
  assert.ok(validateWorkspacePath("/story.md"));
  assert.ok(validateWorkspacePath("script/../story.md"));
  assert.ok(validateWorkspacePath(".reelloom/notes.md"));
  assert.ok(validateWorkspacePath("board/compiled/storyboard.md"));
  assert.ok(validateWorkspacePath(".env.local"));
  assert.equal(validateWorkspacePath("script/S03.md"), null);
  assert.equal(validateWorkspacePath("notes/想法.md"), null);
});
