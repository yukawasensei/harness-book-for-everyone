import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { runRecordsQuery } from "@/features/runs";
import { Alert } from "@/components/ui/alert";
import { buildRunTree, RUNS_FOLDER_ID } from "../lib/run-tree";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { Input } from "@/components/ui/input";
import { useTreeContents } from "../hooks/use-tree-contents";
import { activeNodeId, visibleActiveId } from "../lib/tree-active";
import { buildTree, filterTree, type TreeNode } from "../lib/build-tree";
import { loadExpandedIds, saveExpandedIds } from "../lib/tree-expand";
import type { OpenArtifactTabInput, WorkbenchTab } from "../lib/tabs";
import { TreeView } from "./TreeView";

function allFolderIds(nodes: TreeNode[]): Set<string> {
  const ids = new Set<string>();
  function walk(list: TreeNode[]) {
    for (const node of list) {
      if (node.children?.length) {
        ids.add(node.id);
        walk(node.children);
      }
    }
  }
  walk(nodes);
  return ids;
}

export function ArtifactTree({
  projectId,
  project,
  activeTab,
  onOpen,
  onOpenRun,
  onOpenBrief,
}: {
  projectId: string;
  project: ProjectDetail | null;
  activeTab: WorkbenchTab;
  onOpen: (input: OpenArtifactTabInput) => void;
  onOpenRun: (recordId: string) => void;
  onOpenBrief: () => void;
}) {
  const contents = useTreeContents(projectId, project);
  const [query, setQuery] = useState("");
  const artifacts = useMemo(() => buildTree(project, contents), [project, contents]);
  // 传入空树作 fallback：无本地记忆时不预展版本/场次/实体，只留顶层工序与简报、运行记录。
  const [expanded, setExpanded] = useState<Set<string>>(() => loadExpandedIds(projectId, []));
  const runsOpen = expanded.has(RUNS_FOLDER_ID);
  const runs = useQuery(runRecordsQuery(projectId, runsOpen));
  const roots = useMemo(() => [
    ...artifacts,
    buildRunTree(runs.data, runs.error ? "运行记录读取失败" : "正在读取运行记录…", runs.dataUpdatedAt),
  ], [artifacts, runs.data, runs.error, runs.dataUpdatedAt]);
  const nodes = useMemo(() => filterTree(roots, query), [roots, query]);

  useEffect(() => {
    setExpanded(loadExpandedIds(projectId, []));
  }, [projectId]);

  useEffect(() => {
    saveExpandedIds(projectId, expanded);
  }, [projectId, expanded]);

  const activeId = useMemo(() => activeNodeId(roots, activeTab), [roots, activeTab]);
  const visibleExpanded = useMemo(
    () => (query.trim() ? new Set([...expanded, ...[...allFolderIds(nodes)].filter(id => id !== RUNS_FOLDER_ID)]) : expanded),
    [query, nodes, expanded],
  );
  const displayActiveId = useMemo(
    () => visibleActiveId(nodes, visibleExpanded, activeId),
    [nodes, visibleExpanded, activeId],
  );

  return (
    <div className="flex h-full min-h-0 flex-col" aria-label="产物文件树面板">
      <div className="flex h-11 shrink-0 items-center gap-1.5 border-b border-border/70 bg-card/30 px-panel">
        <Input
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="筛选文件"
          aria-label="筛选文件"
          className="h-8 text-ui bg-muted/40 border-border/60 flex-1 placeholder:text-muted-foreground/70"
        />
      </div>
      {runsOpen && runs.error && <Alert variant="destructive">运行记录读取失败：{runs.error.message}</Alert>}
      {runsOpen && runs.data?.truncated && <Alert variant="warning">清单已截断，只显示部分运行记录。</Alert>}
      <TreeView
        nodes={nodes}
        expanded={visibleExpanded}
        activeId={displayActiveId}
        onExpandedChange={setExpanded}
        onOpen={onOpen}
        onOpenRun={onOpenRun}
        onOpenBrief={onOpenBrief}
      />
    </div>
  );
}
