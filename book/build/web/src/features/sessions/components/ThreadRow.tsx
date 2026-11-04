import { useState } from "react";
import { Pencil } from "lucide-react";
import type { ThreadSummary } from "../../../../../src/server/protocol.js";
import { TreeRow } from "@/components/common/TreeRow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatLocalDateTime } from "@/lib/format/date-time";
import { threadTime } from "../lib/thread-list";

export function ThreadRow({ thread, selected, onSelect, onRename }: {
  thread: ThreadSummary; selected: boolean; onSelect: () => void;
  onRename: (title: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(thread.title);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    if (!title.trim()) { setError("请填写会话标题"); return; }
    setSaving(true); setError("");
    try { await onRename(title.trim()); setEditing(false); }
    catch (err) { setError(err instanceof Error ? err.message : "改名失败"); }
    finally { setSaving(false); }
  }
  if (editing) return (
    <li className="space-y-1 py-1 pl-3">
      <form className="flex flex-wrap gap-1" onSubmit={event => { event.preventDefault(); void save(); }}>
        <Input aria-label="会话标题" value={title} maxLength={200} autoFocus disabled={saving}
          onChange={event => setTitle(event.target.value)} className="h-8" />
        <Button type="submit" size="sm" disabled={saving}>保存</Button>
        <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={() => setEditing(false)}>取消</Button>
      </form>
      {error && <p role="alert" className="text-destructive text-xs">{error}</p>}
    </li>
  );
  return (
    <li className="group/thread flex min-w-0 items-center gap-1">
      <TreeRow asChild active={selected} depth={0} className="w-auto min-w-0 flex-1">
        <Button variant="ghost" onClick={onSelect} aria-current={selected ? "page" : undefined} className="h-auto w-auto min-w-0 justify-start font-normal text-muted-foreground hover:text-foreground">
          <span className="min-w-0 flex-1 truncate text-ui">{thread.title}</span>
          <time dateTime={thread.updated_at} title={formatLocalDateTime(thread.updated_at)} className="text-muted-foreground/60 shrink-0 text-2xs">{threadTime(thread.updated_at)}</time>
        </Button>
      </TreeRow>
      <Button variant="ghost" size="icon" className="size-6 shrink-0 opacity-0 group-hover/thread:opacity-100 focus-visible:opacity-100 text-muted-foreground hover:text-foreground"
        aria-label={`改名：${thread.title}`} onClick={() => { setTitle(thread.title); setError(""); setEditing(true); }}><Pencil className="size-3.5" /></Button>
    </li>
  );
}
