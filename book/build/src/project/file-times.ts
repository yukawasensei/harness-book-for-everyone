import { closeSync, fstatSync, openSync, readSync, statSync } from "node:fs";
import { containedPath } from "./paths.js";
import { STAGES } from "../contracts/index.js";
import type { ProjectFiles } from "./files.js";

export function projectUpdatedAt(store: ProjectFiles, id: string): string {
  const project = store.load(id);
  let latest = statSync(containedPath(store.projectDir(id), "project.json")).mtime.getTime();
  for (const file of ["conversation.jsonl", "audit.jsonl"]) {
    const at = lastLogTimestamp(containedPath(store.projectDir(id), file));
    if (at !== undefined && Number.isFinite(Date.parse(at))) latest = Math.max(latest, Date.parse(at));
  }
  for (const thread of store.threads.list(id)) latest = Math.max(latest, Date.parse(thread.updated_at));
  for (const stage of STAGES) {
    for (const version of project.stages[stage].versions) {
      latest = Math.max(latest, Date.parse(store.versionTimestamp(id, stage, version)));
    }
  }
  return new Date(latest).toISOString();
}

function lastLogTimestamp(file: string): string | undefined {
  let fd: number;
  try { fd = openSync(file, "r"); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined; throw error; }
  try {
    let position = fstatSync(fd).size;
    let tail = Buffer.alloc(0);
    while (position > 0) {
      const chunk = Buffer.alloc(Math.min(position, 4096));
      position -= chunk.length;
      readSync(fd, chunk, 0, chunk.length, position);
      tail = Buffer.concat([chunk, tail]);
      const text = tail.toString("utf8").trimEnd();
      const newline = text.lastIndexOf("\n");
      if (newline >= 0 || position === 0) {
        return text ? (JSON.parse(text.slice(newline + 1)) as { at?: string }).at : undefined;
      }
    }
    return undefined;
  } finally { closeSync(fd); }
}
