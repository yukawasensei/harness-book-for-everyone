import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { runRecordsQuery } from "@/features/runs";
import { Alert } from "@/components/ui/alert";
import { buildRunTree, RUNS_FOLDER_ID } from "../lib/run-tree";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTreeContents } from "../hooks/use-tree-contents";
import { activeNodeId } from "../lib/tree-active";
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
  collapsed,
  onCollapsedChange,
  onOpen,
  onOpenRun,
  onOpenBrief,
}: {
  projectId: string;
  project: ProjectDetail | null;
  activeTab: WorkbenchTab;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  onOpen: (input: OpenArtifactTabInput) => void;
  onOpenRun: (recordId: string) => void;
  onOpenBrief: () => void;
}) {
  const contents = useTreeContents(projectId, project);
  const [query, setQuery] = useState("");
  const artifacts = useMemo(() => buildTree(project, contents), [project, contents]);
  const [expanded, setExpanded] = useState<Set<string>>(() => loadExpandedIds(projectId, artifacts));
  const runsOpen = expanded.has(RUNS_FOLDER_ID) && !collapsed;
  const runs = useQuery(runRecordsQuery(projectId, runsOpen));
  const roots = useMemo(() => [
    ...artifacts,
    buildRunTree(runs.data, runs.error ? "运行记录读取失败" : "正在读取运行记录…", runs.dataUpdatedAt),
  ], [artifacts, runs.data, runs.error, runs.dataUpdatedAt]);
  const nodes = useMemo(() => filterTree(roots, query), [roots, query]);

  useEffect(() => {
    setExpanded(loadExpandedIds(projectId, artifacts));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅切项目时重载展开
  }, [projectId]);

  useEffect(() => {
    saveExpandedIds(projectId, expanded);
  }, [projectId, expanded]);

  const activeId = useMemo(() => activeNodeId(roots, activeTab), [roots, activeTab]);
  const visibleExpanded = useMemo(
    () => (query.trim() ? new Set([...expanded, ...[...allFolderIds(nodes)].filter(id => id !== RUNS_FOLDER_ID)]) : expanded),
    [query, nodes, expanded],
  );

  if (collapsed) {
    return (
      <div className="flex h-full flex-col items-center py-2 bg-card/20">
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="展开文件树"
          onClick={() => onCollapsedChange(false)}
          className="size-7"
        >
          <PanelLeftOpen className="size-3.5" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col" aria-label="产物文件树面板">
      <div className="flex h-9 items-center gap-1.5 border-b border-border/70 bg-card/30 px-2">
        <Input
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="筛选文件"
          aria-label="筛选文件"
          className="h-7 text-xs bg-muted/40 border-border/60 flex-1 placeholder:text-muted-foreground/70"
        />
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="收起文件树"
          onClick={() => onCollapsedChange(true)}
          className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
        >
          <PanelLeftClose className="size-3.5" />
        </Button>
      </div>
      {runsOpen && runs.error && <Alert variant="destructive">运行记录读取失败：{runs.error.message}</Alert>}
      {runsOpen && runs.data?.truncated && <Alert variant="warning">清单已截断，只显示部分运行记录。</Alert>}
      <TreeView
        nodes={nodes}
        expanded={visibleExpanded}
        activeId={activeId}
        onExpandedChange={setExpanded}
        onOpen={onOpen}
        onOpenRun={onOpenRun}
        onOpenBrief={onOpenBrief}
      />
    </div>
  );
}
