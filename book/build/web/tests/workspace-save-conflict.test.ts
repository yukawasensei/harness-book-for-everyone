import assert from "node:assert/strict";
import { test } from "node:test";
import { createTwoFilesPatch } from "diff";
import { isVersionConflict, WorkspaceApiError } from "@/lib/api/workspace-files";
import {
  buildConflictState,
  isDraftDirty,
  resolveOverwritePayload,
} from "@/features/workbench/lib/save-conflict";
import { buildLocalDiffRows, parseUnifiedDiff } from "@/features/workbench/lib/unified-diff";

test("保存冲突识别 409 version_conflict 并生成覆盖载荷", () => {
  const err = new WorkspaceApiError(
    409,
    "version_conflict",
    { path: "story.md", current_hash: "hash-agent-v2" },
    "文件版本冲突",
  );
  assert.equal(isVersionConflict(err), true);

  const conflict = buildConflictState(err, "story.md", "hash-user-v1", "我的改写正文");
  assert.ok(conflict);
  assert.equal(conflict.message, "文件已被 agent 修改");
  assert.equal(conflict.baseHash, "hash-user-v1");
  assert.equal(conflict.currentHash, "hash-agent-v2");
  assert.deepEqual(resolveOverwritePayload(conflict), {
    path: "story.md",
    content: "我的改写正文",
    base_hash: "hash-agent-v2",
  });

  const deletedErr = new WorkspaceApiError(
    409,
    "version_conflict",
    { path: "story.md", current_hash: null },
    "文件已被删除",
  );
  const deletedConflict = buildConflictState(deletedErr, "story.md", "hash-user-v1", "草稿");
  assert.ok(deletedConflict);
  assert.equal(deletedConflict.currentHash, null);
  assert.equal(resolveOverwritePayload(deletedConflict).base_hash, null);

  const otherErr = new WorkspaceApiError(409, "destination_exists", { path: "b.md", current_hash: "x" });
  assert.equal(isVersionConflict(otherErr), false);
  assert.equal(buildConflictState(otherErr, "story.md", "h", "x"), null);
});

test("isDraftDirty 正确区分未改动与已编辑草稿", () => {
  assert.equal(isDraftDirty(undefined, "hello"), false);
  assert.equal(isDraftDirty("hello", "hello"), false);
  assert.equal(isDraftDirty("hello!", "hello"), true);
});

test("parseUnifiedDiff 与 buildLocalDiffRows 输出行号与字符级高亮段", () => {
  const patch = createTwoFilesPatch("story.md", "story.md", "第一行\n旧台词\n第三行\n", "第一行\n新台词\n第三行\n");
  const rows = parseUnifiedDiff(patch);
  assert.equal(rows[0]!.kind, "hunk");
  const removed = rows.find(r => r.kind === "remove");
  const added = rows.find(r => r.kind === "add");
  assert.ok(removed && added);
  assert.equal(removed.oldLine, 2);
  assert.equal(added.newLine, 2);
  assert.ok(removed.segments?.some(s => s.changed && s.text === "旧"));
  assert.ok(added.segments?.some(s => s.changed && s.text === "新"));

  const localRows = buildLocalDiffRows("甲乙丙\n不变", "甲丁丙\n不变");
  const localAdd = localRows.find(r => r.kind === "add");
  assert.ok(localAdd?.segments?.some(s => s.changed && s.text === "丁"));
});
