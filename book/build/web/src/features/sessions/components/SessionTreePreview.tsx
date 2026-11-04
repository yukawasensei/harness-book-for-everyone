import { useState } from "react";
import type { ProjectDetail, ThreadSummary } from "../../../../../src/server/protocol.js";
import { initialWorkflow } from "../../../../../src/workflow/index.js";
import { SessionList } from "./SessionList";

const at = "2026-11-04T00:00:00.000Z";
const project: ProjectDetail = { format_version: 2, id: "preview", title: "老钟表店", updated_at: at,
  stages: initialWorkflow(), running: null, last_run: null,
  run_blocked_reasons: { story: null, script: null, bible: null, board: null },
};
project.stages.story.status = "pending_review";
/** 独立内存示例，不连接服务、不改写真实项目。 */
export function SessionTreePreview() {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("main");
  const [threads, setThreads] = useState<ThreadSummary[]>([
    { id: "main", title: "主线", created_at: at, updated_at: at },
    { id: "ending", title: "再试一个结局", created_at: at, updated_at: at },
  ]);
  return <section className="mx-auto max-w-5xl space-y-3 p-6">
    <h2 className="text-sm font-semibold">项目与会话树（SessionList · TreeRow）</h2>
    <div className="border-border bg-sidebar h-80 max-w-sm overflow-hidden rounded-md border">
      <SessionList projects={[project]} selectedId="preview" selectedThreadId={selected} threadsByProject={{ preview: threads }}
        search={search} onSearchChange={setSearch} onCreate={() => { setSearch(""); }} onSelect={() => setSelected("main")}
        onSelectThread={(_id, threadId) => setSelected(threadId)}
        onCreateThread={async () => {
          const id = `demo-${threads.length}`;
          setThreads(rows => [...rows, { id, title: "新会话", created_at: at, updated_at: new Date().toISOString() }]);
          setSelected(id);
        }}
        onRenameThread={async (_id, threadId, title) => { setThreads(rows => rows.map(row => row.id === threadId ? { ...row, title } : row)); }} />
    </div>
  </section>;
}
