import { randomUUID } from "node:crypto";
import type {
  WorkspaceAccepted, WorkspaceEvent, WorkspaceFileVersion, WorkspaceSnapshot,
} from "../server/protocol.js";
import { Workspace } from "./workspace.js";

export function optional<T>(read: () => T): T | undefined {
  try { return read(); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

export type PendingEvent = WorkspaceEvent extends infer Event
  ? Event extends WorkspaceEvent ? Omit<Event, "seq" | "at"> : never
  : never;

export type Revision = WorkspaceFileVersion[];
interface RunRevision { id: string; side: "before" | "after"; files: Revision }
interface AcceptedRequest { id: string; fingerprint: string; result: WorkspaceAccepted }
export interface StoredSnapshot { summary: WorkspaceSnapshot; stale: boolean }
interface Commit {
  events: WorkspaceEvent[];
  revision?: RunRevision;
  request?: AcceptedRequest;
  snapshot?: StoredSnapshot;
  assembly?: Revision;
}

export class WorkspaceHistory {
  readonly events: WorkspaceEvent[] = [];
  readonly versions = new Map<string, Revision>();
  readonly requests = new Map<string, AcceptedRequest>();
  readonly snapshots = new Map<string, StoredSnapshot>();
  assembly?: Revision;
  private readonly subscribers = new Set<(event: WorkspaceEvent) => void>();

  constructor(private workspace: Workspace, private redact: (text: string) => string) {
    const text = optional(() => workspace.readSystem("audit.jsonl")) ?? "";
    const lines = text.split("\n");
    // An incomplete append has no terminating LF and was never published.
    if (lines.pop()) workspace.writeSystem("audit.jsonl", lines.length ? lines.join("\n") + "\n" : "");
    for (const line of lines) if (line) this.apply(JSON.parse(line) as Commit);
  }

  private apply(commit: Commit) {
    this.events.push(...commit.events);
    const { revision, request, snapshot, assembly } = commit;
    if (revision) this.versions.set(`run:${revision.id}:${revision.side}`, revision.files);
    if (request) this.requests.set(request.id, request);
    if (snapshot) this.snapshots.set(snapshot.summary.id, snapshot);
    if (assembly) this.assembly = assembly;
  }

  get cursor() { return this.events.at(-1)?.seq ?? 0; }

  record(events: PendingEvent[], state: Omit<Commit, "events"> = {}) {
    const at = new Date().toISOString();
    const offset = this.cursor + 1;
    const commit: Commit = { ...state, events: events.map((event, index) => ({
      ...event, at, seq: offset + index,
    })) };
    // Request IDs and file paths are protocol identifiers. Redact free text before recording it.
    const line = JSON.stringify(commit);
    this.workspace.appendSystem("audit.jsonl", line + "\n");
    this.apply(commit);
    for (const event of commit.events) for (const subscriber of this.subscribers) subscriber(event);
    return commit.events;
  }

  publish(event: PendingEvent) { this.record([event]); }

  connect(after: number, send: (event: WorkspaceEvent) => void) {
    // Replay and subscribe in one synchronous operation on the project journal.
    for (const event of this.events) if (event.seq > after) send(event);
    this.subscribers.add(send);
    return () => { this.subscribers.delete(send); };
  }

  clean(text: string) { return this.redact(text); }

  newSnapshot(deliveryId: string, files: Revision, changes: WorkspaceSnapshot["changed_since_delivery"], stale: boolean): StoredSnapshot {
    return { summary: {
      id: randomUUID(), delivery_id: deliveryId, created_at: new Date().toISOString(),
      files, changed_since_delivery: changes,
    }, stale };
  }
}
