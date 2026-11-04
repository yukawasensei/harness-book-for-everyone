import { closeSync, constants, fstatSync, openSync, readSync } from "node:fs";
import type { RunRecordEvent } from "../server/protocol.js";

export const TRACE_LIMITS = Object.freeze({ field_chars: 16_384, line_bytes: 1_048_576, scan_bytes: 16_777_216,
  response_bytes: 1_048_576, events: 2000, depth: 20, container_items: 100 });

/** 固定块读取，超大行只计数而不保留原文；扫描上限也适用于列表摘要。 */
export function* traceLines(file: string, state: { truncated: boolean }): Generator<RunRecordEvent> {
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) throw new Error("运行记录必须为普通文件");
    const size = Math.min(stat.size, TRACE_LIMITS.scan_bytes);
    state.truncated = stat.size > size;
    const block = Buffer.alloc(65_536);
    let position = 0, line = 0, bytes = 0, parts: Buffer[] = [];
    const take = (piece: Buffer) => {
      bytes += piece.length;
      if (bytes <= TRACE_LIMITS.line_bytes) parts.push(Buffer.from(piece));
      else parts = [];
    };
    const row = (): RunRecordEvent | null => {
      line++;
      if (bytes > TRACE_LIMITS.line_bytes) return { line, error: "line_too_large", original_bytes: bytes };
      const text = Buffer.concat(parts).toString("utf8").trim();
      if (!text) return null;
      try {
        const event: unknown = JSON.parse(text);
        return event && typeof event === "object" && !Array.isArray(event)
          ? { line, event: event as Record<string, unknown> } : { line, error: "invalid_event" };
      } catch { return { line, error: "invalid_json" }; }
    };
    while (position < size) {
      const count = readSync(fd, block, 0, Math.min(block.length, size - position), position);
      if (!count) break;
      position += count;
      let start = 0;
      for (let end = 0; end < count; end++) if (block[end] === 10) {
        take(block.subarray(start, end));
        const entry = row();
        if (entry) yield entry;
        bytes = 0; parts = []; start = end + 1;
      }
      take(block.subarray(start, count));
    }
    // 截断的扫描边界不是坏行；真正的文件尾即使未换行仍尝试解析。
    if (bytes && !state.truncated) { const entry = row(); if (entry) yield entry; }
  } finally { closeSync(fd); }
}

export function truncateEvent(event: Record<string, unknown>): Pick<RunRecordEvent, "event" | "truncations"> {
  const truncations: NonNullable<RunRecordEvent["truncations"]> = [];
  function visit(value: unknown, path: string, depth: number): unknown {
    if (typeof value === "string" && value.length > TRACE_LIMITS.field_chars) {
      truncations.push({ path, original_length: value.length, unit: "utf16" });
      const preview = value.slice(0, TRACE_LIMITS.field_chars);
      return /[\uD800-\uDBFF]$/.test(preview) ? preview.slice(0, -1) : preview;
    }
    if (!value || typeof value !== "object") return value;
    const count = Array.isArray(value) ? value.length : Object.keys(value).length;
    if (depth >= TRACE_LIMITS.depth) {
      truncations.push({ path, original_length: count, unit: "depth" }); return null;
    }
    if (count > TRACE_LIMITS.container_items) truncations.push({ path, original_length: count, unit: Array.isArray(value) ? "items" : "properties" });
    if (Array.isArray(value)) return value.slice(0, TRACE_LIMITS.container_items).map((v, i) => visit(v, `${path}/${i}`, depth + 1));
    return Object.fromEntries(Object.entries(value).slice(0, TRACE_LIMITS.container_items).map(([key, v]) =>
      [key, visit(v, `${path}/${key.replaceAll("~", "~0").replaceAll("/", "~1")}`, depth + 1)]));
  }
  return { event: visit(event, "", 0) as Record<string, unknown>, ...(truncations.length ? { truncations } : {}) };
}
