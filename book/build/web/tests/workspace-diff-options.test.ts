import assert from "node:assert/strict";
import { test } from "node:test";
import type { WorkspaceEvent, WorkspaceSnapshot } from "@server/protocol";
import { buildDiffVersionOptions } from "@/features/workbench/lib/diff-options";

function formatLocalHHmm(iso: string): string {
  const parts = new Map(
    new Intl.DateTimeFormat("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(iso))
      .map(p => [p.type, p.value]),
  );
  return `${parts.get("hour")}:${parts.get("minute")}`;
}

test("对比版本下拉显示中文轮次/快照序号与 HH:mm，不暴露原始 hex ID 且将其放入 title", () => {
  const snap1At = "2026-12-06T11:20:00.000Z";
  const snap2At = "2026-12-06T11:35:00.000Z";
  const run1Start = "2026-12-06T11:22:00.000Z";
  const run1End = "2026-12-06T11:23:00.000Z";
  const run2Start = "2026-12-06T11:26:00.000Z";
  const run2Change = "2026-12-06T11:27:00.000Z";
  const run2End = "2026-12-06T11:28:00.000Z";

  // 服务端按最新在前返回快照
  const snapshots: WorkspaceSnapshot[] = [
    {
      id: "b2c3d4e5f6a7",
      delivery_id: "del-2",
      created_at: snap2At,
      files: [{ path: "bible/C01.md", hash: "h2" }],
      changed_since_delivery: [],
    },
    {
      id: "a1b2c3d4e5f6",
      delivery_id: "del-1",
      created_at: snap1At,
      files: [],
      changed_since_delivery: [],
    },
  ];

  const events: WorkspaceEvent[] = [
    {
      seq: 1,
      at: run1Start,
      type: "run_started",
      run_id: "8f0e11223344",
      data: { message_id: "m1", model: "qwen" },
    },
    {
      seq: 2,
      at: run1End,
      type: "run_finished",
      run_id: "8f0e11223344",
      data: { stop_reason: "stop", duration_ms: 1000, turns: 1 },
    },
    {
      seq: 3,
      at: run2Start,
      type: "run_started",
      run_id: "1c2a36bd99aa",
      data: { message_id: "m2", model: "qwen" },
    },
    {
      seq: 4,
      at: run2Change,
      type: "file_changed",
      run_id: "1c2a36bd99aa",
      data: {
        path: "bible/C01.md",
        before_hash: "h0",
        after_hash: "h1",
        actor: "agent",
        change_id: "9e8d7c6b5a4f",
      },
    },
    {
      seq: 5,
      at: run2End,
      type: "run_finished",
      run_id: "1c2a36bd99aa",
      data: { stop_reason: "awaiting_review", duration_ms: 2000, turns: 2 },
    },
  ];

  const options = buildDiffVersionOptions(
    snapshots,
    events,
    "bible/C01.md",
    "run:deadbeef1234:before",
    "workspace",
  );

  // 所有选项展示标签均不得包含原始 hex ID
  for (const opt of options) {
    assert.doesNotMatch(
      opt.label,
      /b2c3d4e5|a1b2c3d4|8f0e1122|1c2a36bd|9e8d7c6b|deadbeef/,
      `label 不应包含原始 hex ID: ${opt.label}`,
    );
  }

  const snap2Opt = options.find(o => o.value === "snapshot:b2c3d4e5f6a7");
  const snap1Opt = options.find(o => o.value === "snapshot:a1b2c3d4e5f6");
  assert.equal(snap2Opt?.label, `快照 #2 · ${formatLocalHHmm(snap2At)}`);
  assert.equal(snap1Opt?.label, `快照 #1 · ${formatLocalHHmm(snap1At)} · 无此文件`);
  assert.match(snap2Opt?.title ?? "", /b2c3d4e5f6a7/);
  assert.match(snap1Opt?.title ?? "", /a1b2c3d4e5f6/);
  // 最新快照排在较早快照之前
  assert.ok(options.indexOf(snap2Opt!) < options.indexOf(snap1Opt!));

  const run2BeforeOpt = options.find(o => o.value === "run:1c2a36bd99aa:before");
  const run2AfterOpt = options.find(o => o.value === "run:1c2a36bd99aa:after");
  assert.equal(run2BeforeOpt?.label, `第 2 轮开始前 · ${formatLocalHHmm(run2Start)}`);
  assert.equal(run2AfterOpt?.label, `第 2 轮结束后 · ${formatLocalHHmm(run2End)}`);
  assert.match(run2BeforeOpt?.title ?? "", /1c2a36bd99aa/);
  assert.match(run2AfterOpt?.title ?? "", /1c2a36bd99aa/);

  const changeBeforeOpt = options.find(o => o.value === "change:9e8d7c6b5a4f:before");
  const changeAfterOpt = options.find(o => o.value === "change:9e8d7c6b5a4f:after");
  assert.equal(changeBeforeOpt?.label, `第 1 次改动前 · ${formatLocalHHmm(run2Change)}`);
  assert.equal(changeAfterOpt?.label, `第 1 次改动后 · ${formatLocalHHmm(run2Change)}`);
  assert.match(changeBeforeOpt?.title ?? "", /9e8d7c6b5a4f/);

  const fallbackOpt = options.find(o => o.value === "run:deadbeef1234:before");
  assert.equal(fallbackOpt?.label, "指定轮次开始前");
  assert.match(fallbackOpt?.title ?? "", /deadbeef1234/);
});
