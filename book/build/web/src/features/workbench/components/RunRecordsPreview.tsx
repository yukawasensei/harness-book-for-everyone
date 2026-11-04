import { useState } from "react";
import type { RunRecordResponse, RunRecordSummary } from "@server/protocol";
import { Alert } from "@/components/ui/alert";
import { RunRecordView } from "@/features/runs";
import { buildRunTree, RUNS_FOLDER_ID } from "../lib/run-tree";
import { closeTabInState, defaultTabsState, openRunRecordInState } from "../lib/tabs";
import { TreeView } from "./TreeView";
import { WorkbenchTabBar } from "./WorkbenchTabBar";

const summary: RunRecordSummary = {
  id: "example-run", stage: "script", started_at: "2026-11-04T03:00:00Z",
  duration_ms: 1200, turns: 2, stop_reason: "draft_written", has_errors: true, scan_truncated: true,
};
const example: RunRecordResponse = {
  id: summary.id, truncated: true,
  limits: { field_chars: 16384, line_bytes: 1048576, scan_bytes: 16777216, response_bytes: 1048576, events: 2000, depth: 20, container_items: 100 },
  events: [
    { line: 1, event: { type: "custom", customType: "stage_run_start", timestamp: summary.started_at,
      data: { stage: "script", model: "offline/example", system_prompt: "只从已采用的故事读取上下文。", prompt: "请完成剧本。" } } },
    { line: 2, event: { type: "message", message: { role: "assistant", content: [
      { type: "text", text: "先检查故事，再逐场交稿。" }, { type: "toolCall", name: "write_scene", arguments: { scene: "S01" } },
    ] } } },
    { line: 3, event: { type: "message", message: { role: "toolResult", toolName: "write_scene", isError: true, content: [{ type: "text", text: "场次缺少标题" }] } } },
    { line: 4, error: "invalid_json" },
    { line: 5, event: { type: "custom", customType: "stage_run_end", data: { stop_reason: "draft_written", turns: 2, duration_ms: 1200, usage: { totalTokens: 120 } } },
      truncations: [{ path: "/data/errors", original_length: 120, unit: "items" }] },
  ],
};

/** ?design 内存示例：使用真实标签、文件树和记录展示，不访问 API。 */
export function RunRecordsPreview() {
  const [state, setState] = useState(defaultTabsState);
  const [expanded, setExpanded] = useState(new Set<string>());
  const nodes = [buildRunTree({ records: [summary], truncated: true }, "", Date.parse(summary.started_at) + 120000)];
  const active = state.tabs.find(tab => tab.id === state.activeId);
  return (
    <div className="border-border overflow-hidden rounded-md border">
      <WorkbenchTabBar tabs={state.tabs} activeId={state.activeId}
        onFocus={activeId => setState(current => ({ ...current, activeId }))}
        onClose={id => setState(current => closeTabInState(current, id))} />
      <div className="grid h-96 min-w-0 grid-cols-1 md:grid-cols-2">
        <div className="flex min-h-0 flex-col border-b border-border md:border-r md:border-b-0">
          {expanded.has(RUNS_FOLDER_ID) && <Alert variant="warning">清单已截断，只显示部分运行记录。</Alert>}
          <TreeView nodes={nodes} expanded={expanded} activeId={state.activeId}
            onExpandedChange={setExpanded} onOpen={() => {}}
            onOpenRun={recordId => setState(current => openRunRecordInState(current, recordId))} />
        </div>
        <div className="min-h-0 min-w-0">
          {active?.kind === "run-record" ? <RunRecordView record={example} summary={summary} />
            : <div className="p-3"><Alert>展开「运行记录」，点击记录查看只读时间线。</Alert></div>}
        </div>
      </div>
    </div>
  );
}
