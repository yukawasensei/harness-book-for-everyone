import assert from "node:assert/strict";
import { test } from "node:test";
import { restoreTranscript } from "./server/timeline.js";

test("restoreTranscript：工具项分别保留调用开始与结果结束时间，不互相覆盖", () => {
  const entries: Record<string, unknown>[] = [
    {
      type: "message",
      timestamp: "2026-11-12T11:00:00.000Z",
      message: {
        role: "assistant",
        content: [{ type: "toolCall", id: "call-1", name: "propose_directions", arguments: {} }],
      },
    },
    {
      type: "message",
      timestamp: "2026-11-12T11:00:00.719Z",
      message: {
        role: "toolResult",
        toolCallId: "call-1",
        isError: false,
        content: [{ type: "text", text: "ok" }],
      },
    },
    {
      type: "message",
      timestamp: "2026-11-12T11:01:00.000Z",
      message: {
        role: "assistant",
        content: [
          { type: "text", text: "中间说明" },
          { type: "toolCall", id: "call-2", name: "read_upstream", arguments: { stage: "story" } },
        ],
      },
    },
    {
      type: "message",
      timestamp: "2026-11-12T11:01:01.400Z",
      message: {
        role: "toolResult",
        toolCallId: "call-2",
        isError: false,
        content: [{ type: "text", text: "ok" }],
      },
    },
  ];

  const items = restoreTranscript(entries, data => data);
  const tools = items.filter(item => item.type === "tool");
  assert.equal(tools.length, 2);
  assert.equal(tools[0]?.started_at, "2026-11-12T11:00:00.000Z");
  assert.equal(tools[0]?.ended_at, "2026-11-12T11:00:00.719Z");
  assert.equal(tools[1]?.started_at, "2026-11-12T11:01:00.000Z");
  assert.equal(tools[1]?.ended_at, "2026-11-12T11:01:01.400Z");
});
