import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ProjectEvents } from "./server/events.js";
import type { ProjectEvent, TimelineItem } from "./server/protocol.js";
import { HttpError } from "./server/http.js";
import { StageRuns } from "./server/runs.js";
import { ProjectTimeline } from "./server/timeline.js";
import { fixture, sample } from "./testing/fixtures.js";

test("旧提示只在服务端读出时补类型，保留原文、显式类型及磁盘旧文件", () => {
  const f = fixture(), id = f.project.id;
  try {
    const texts = ["今日配额已用完", "HTTP 429", "剧本待更新", "服务重启，上次运行已中断", "普通历史说明", "配额与待更新及中断"];
    const old: TimelineItem[] = texts.map((text, i) => ({ kind: "assistant_note", id: `old-${i}`, at: "2026-01-01T00:00:00.000Z", text }));
    f.store.appendConversation(id, old);
    const file = join(f.store.projectDir(id), "conversation.jsonl");
    const before = readFileSync(file, "utf8"), mtime = statSync(file).mtimeMs;
    f.store.threads.append(id, "main", [{ kind: "assistant_note", id: "explicit", at: old[0].at, text: "配额待更新中断", notice_kind: "info" }]);
    const timeline = new ProjectTimeline(f.store, new ProjectEvents(), data => data);
    const items = timeline.read(id);
    assert.deepEqual(items.map(item => item.kind === "assistant_note" && item.notice_kind), ["quota", "quota", "stale", "interrupted", "info", "quota", "info"]);
    assert.deepEqual(items.slice(0, old.length).map(item => item.kind === "assistant_note" && item.text), texts);
    assert.deepEqual(timeline.read(id), items);
    assert.equal(readFileSync(file, "utf8"), before);
    assert.equal(statSync(file).mtimeMs, mtime);
    assert.equal(f.store.threads.read(id)?.[0].kind, "assistant_note");
    assert.ok(!Object.hasOwn(f.store.threads.read(id)![0], "notice_kind"));
    const thread = f.store.threads.create(id);
    f.store.threads.append(id, thread.id, old);
    const threadFile = join(f.store.projectDir(id), "threads", `${thread.id}.jsonl`);
    const threadBefore = readFileSync(threadFile, "utf8");
    assert.deepEqual(timeline.read(id, thread.id).map(item => item.kind === "assistant_note" && item.notice_kind), ["quota", "quota", "stale", "interrupted", "info", "quota"]);
    assert.equal(readFileSync(threadFile, "utf8"), threadBefore);
  } finally { f.cleanup(); }
});

test("五种显式提示在写盘、SSE 和重读时保留类型，无须文案关键词", () => {
  const f = fixture(), events = new ProjectEvents(), published: ProjectEvent[] = [];
  events.publish = (_id, event) => { published.push(event); };
  const timeline = new ProjectTimeline(f.store, events, data => data);
  try {
    for (const notice_kind of ["quota", "stale", "error", "interrupted", "info"] as const) {
      const item = timeline.add(f.project.id, { kind: "assistant_note", notice_kind, text: "一条系统说明" });
      assert.ok(item.kind === "assistant_note" && item.notice_kind === notice_kind);
      assert.deepEqual(f.store.threads.read(f.project.id)?.at(-1), item);
      assert.deepEqual(published.at(-1), { type: "timeline_item", thread_id: "main", item });
      assert.deepEqual(timeline.read(f.project.id).at(-1), item);
    }
  } finally { f.cleanup(); }
});

for (const automatic of [false, true]) test(`启动遭拒按 HTTP 状态写类型，不依赖错误文案（${automatic ? "自动推进" : "消息"}）`, async () => {
  for (const [status, expected] of [[429, "quota"], [503, "error"]] as const) {
    const f = fixture(), id = f.project.id;
    const events = new ProjectEvents();
    const timeline = new ProjectTimeline(f.store, events, data => data);
    const runs = new StageRuns(f.dir, f.store, events, async () => { throw new Error("不应请求模型"); }, () => { throw new HttpError(status, "暂时无法继续"); }, timeline);
    try {
      if (automatic) {
        f.store.writeDraft(id, "story", sample("story")); f.store.adopt(id, "story", 1);
        await runs.autoAdvance(id, "story");
      } else {
        await assert.rejects(runs.message(id, "开始创作"), (error: unknown) => error instanceof HttpError && error.status === status);
      }
      const items = f.store.threads.read(id)!.filter(item => item.kind === "assistant_note");
      assert.equal(items.length, 1);
      assert.equal(items[0].notice_kind, expected);
      assert.match(items[0].text, /暂时无法继续/);
      assert.equal(timeline.read(id).find(item => item.id === items[0].id)?.kind, "assistant_note");
    } finally { await runs.close(); f.cleanup(); }
  }
});
