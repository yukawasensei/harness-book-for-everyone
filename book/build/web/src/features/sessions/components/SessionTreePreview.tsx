import { useState } from "react";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { initialWorkflow } from "../../../../../src/workflow/index.js";
import { SessionList } from "./SessionList";

const at = "2026-11-04T00:00:00.000Z";
const sample: ProjectDetail = { format_version: 2, id: "preview", title: "老钟表店", updated_at: at,
  stages: initialWorkflow(), running: null, last_run: null,
  run_blocked_reasons: { story: null, script: null, bible: null, board: null },
};
sample.stages.story.status = "pending_review";

/** 独立内存示例，不连接服务、不改写真实项目。 */
export function SessionTreePreview() {
  const [projects, setProjects] = useState([sample]);
  const [selectedId, setSelectedId] = useState("preview");
  return <section className="mx-auto max-w-5xl space-y-3 p-6">
    <h2 className="text-sm font-semibold">项目列表（SessionList · TreeRow）</h2>
    <div className="border-border bg-sidebar h-80 max-w-sm overflow-hidden rounded-md border">
      <SessionList projects={projects} selectedId={selectedId}
        onSelect={setSelectedId}
        onCreate={() => {
          const id = `demo-${projects.length}`;
          setProjects(rows => [...rows, { ...sample, id, title: "新项目", updated_at: new Date().toISOString() }]);
          setSelectedId(id);
        }} />
    </div>
  </section>;
}
