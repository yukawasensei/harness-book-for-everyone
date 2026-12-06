import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import type { WorkspaceEvent } from "../../src/server/protocol.js";
import {
  applyWorkspaceEvent,
  connectWorkspaceEvents,
  mergeWorkspaceEvents,
  parseSseFrames,
  queryKeys,
} from "../src/lib/api/index.js";

const ev = (seq: number, type: WorkspaceEvent["type"], data: unknown, runId: string | null = null): WorkspaceEvent =>
  ({ seq, at: "2026-12-06T10:00:00Z", type, run_id: runId, data }) as WorkspaceEvent;

test("parseSseFrames 忽略心跳注释并完整拆出多帧数据", () => {
  const raw = ": keepalive\n\nid: 5\ndata: {\"seq\":5}\n\nid: 6\ndata: {\"seq\":6}\n\nid: 7\ndata: {\"partial\":";
  const { frames, rest } = parseSseFrames(raw);
  assert.equal(frames.length, 2);
  assert.deepEqual(frames[0], { id: 5, data: "{\"seq\":5}" });
  assert.deepEqual(frames[1], { id: 6, data: "{\"seq\":6}" });
  assert.equal(rest, "id: 7\ndata: {\"partial\":");
});

test("mergeWorkspaceEvents 按 seq 去重升序并推进游标", () => {
  const e1 = ev(1, "run_started", { message_id: "m1", model: "demo" }, "r1");
  const e2 = ev(2, "message", { id: "m1", role: "assistant", text: "hi" }, "r1");
  const e3 = ev(3, "run_finished", { stop_reason: "stop", duration_ms: 100, turns: 1 }, "r1");

  const merged = mergeWorkspaceEvents({ events: [e2, e1], cursor: 2 }, [e2, e3]);
  assert.deepEqual(merged.events.map(e => e.seq), [1, 2, 3]);
  assert.equal(merged.cursor, 3);
});

test("connectWorkspaceEvents 先取时间线再连 after，断线续接带 Last-Event-ID 且按 seq 去重", async () => {
  const requests: Array<{ url: string; lastEventId?: string }> = [];
  const receivedSeqs: number[] = [];
  const statuses: string[] = [];
  let streamTurn = 0;

  const encoder = new TextEncoder();
  const makeStream = (chunks: string[], failAfter = false) => {
    let index = 0;
    return new ReadableStream<Uint8Array>({
      pull(controller) {
        if (index < chunks.length) {
          controller.enqueue(encoder.encode(chunks[index++]!));
          return;
        }
        if (failAfter) controller.error(new Error("stream dropped"));
        else controller.close();
      },
    });
  };

  let resolveDone!: () => void;
  const donePromise = new Promise<void>(resolve => { resolveDone = resolve; });

  const conn = connectWorkspaceEvents(
    "proj-1",
    {
      onSnapshot: () => {},
      onEvent: event => {
        receivedSeqs.push(event.seq);
        if (event.seq === 4) resolveDone();
      },
      onConnection: status => statuses.push(status),
    },
    {
      retryMs: 5,
      getTimeline: async () => ({
        events: [ev(1, "run_started", { message_id: "m1", model: "demo" }, "r1")],
        cursor: 2,
      }),
      fetchImpl: async (input, init) => {
        const headers = new Headers(init?.headers);
        requests.push({
          url: String(input),
          lastEventId: headers.get("Last-Event-ID") ?? undefined,
        });
        streamTurn += 1;
        if (streamTurn === 1) {
          const dup = JSON.stringify(ev(1, "run_started", { message_id: "m1", model: "demo" }, "r1"));
          const next = JSON.stringify(ev(3, "message", { id: "m1", role: "assistant", text: "你好" }, "r1"));
          return new Response(makeStream([`: ping\n\nid: 1\ndata: ${dup}\n\nid: 3\ndata: ${next}\n\n`], true), { status: 200 });
        }
        const resumed = JSON.stringify(ev(4, "run_finished", { stop_reason: "stop", duration_ms: 50, turns: 1 }, "r1"));
        return new Response(makeStream([`id: 4\ndata: ${resumed}\n\n`], false), { status: 200 });
      },
    },
  );

  await donePromise;
  conn.close();

  assert.equal(requests.length >= 2, true);
  assert.equal(requests[0].url, "/api/projects/proj-1/events?after=2");
  assert.equal(requests[0].lastEventId, undefined);
  assert.equal(requests[1].url, "/api/projects/proj-1/events?after=3");
  assert.equal(requests[1].lastEventId, "3");
  assert.deepEqual(receivedSeqs, [3, 4]);
  assert.ok(statuses.includes("live"));
  assert.ok(statuses.includes("reconnecting"));
});

test("applyWorkspaceEvent 按事件失效文件、快照和项目摘要查询键", () => {
  const client = new QueryClient();
  const invalidated: unknown[][] = [];
  const origInvalidate = client.invalidateQueries.bind(client);
  client.invalidateQueries = (async (filters: { queryKey?: unknown[] }) => {
    if (filters?.queryKey) invalidated.push([...filters.queryKey]);
    return origInvalidate(filters as Parameters<QueryClient["invalidateQueries"]>[0]);
  }) as QueryClient["invalidateQueries"];

  applyWorkspaceEvent(client, "p1", ev(1, "file_changed", {
    path: "story.md", before_hash: null, after_hash: "h1", actor: "agent", change_id: "c1",
  }, "r1"));
  applyWorkspaceEvent(client, "p1", ev(2, "validation", {
    scope: "script",
    check: { status: "error", issues: [{ severity: "error", path: "script/S01.md", line: 3, message: "缺场次", hint: "补充标题" }] },
  }, "r1"));
  applyWorkspaceEvent(client, "p1", ev(3, "delivery_decided", {
    id: "d1", decision: "adopted", snapshot_id: "snap-1",
  }));

  assert.deepEqual(invalidated, [
    [...queryKeys.files("p1")],
    [...queryKeys.file("p1", "story.md")],
    [...queryKeys.files("p1")],
    [...queryKeys.file("p1", "script/S01.md")],
    [...queryKeys.snapshots("p1")],
    [...queryKeys.project("p1")],
    [...queryKeys.projects],
  ]);
});
