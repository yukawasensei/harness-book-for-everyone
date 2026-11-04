import { useEffect, useMemo, useState } from "react";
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
}: {
  projectId: string;
  project: ProjectDetail | null;
  activeTab: WorkbenchTab;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  onOpen: (input: OpenArtifactTabInput) => void;
}) {
  const contents = useTreeContents(projectId, project);
  const [query, setQuery] = useState("");
  const roots = useMemo(() => buildTree(project, contents), [project, contents]);
  const nodes = useMemo(() => filterTree(roots, query), [roots, query]);
  const [expanded, setExpanded] = useState<Set<string>>(() => loadExpandedIds(projectId, roots));

  useEffect(() => {
    setExpanded(loadExpandedIds(projectId, roots));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅切项目时重载展开
  }, [projectId]);

  useEffect(() => {
    saveExpandedIds(projectId, expanded);
  }, [projectId, expanded]);

  const activeId = useMemo(() => activeNodeId(roots, activeTab), [roots, activeTab]);
  const visibleExpanded = useMemo(
    () => (query.trim() ? allFolderIds(nodes) : expanded),
    [query, nodes, expanded],
  );

  if (collapsed) {
    return (
      <div className="flex h-full flex-col items-center py-2">
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="展开文件树"
          onClick={() => onCollapsedChange(false)}
        >
          <PanelLeftOpen />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col" aria-label="产物文件树面板">
      <div className="flex items-center gap-1 border-b border-border px-2 py-1.5">
        <Input
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="筛选文件"
          aria-label="筛选文件"
          className="flex-1"
        />
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="收起文件树"
          onClick={() => onCollapsedChange(true)}
        >
          <PanelLeftClose />
        </Button>
      </div>
      <TreeView
        nodes={nodes}
        expanded={visibleExpanded}
        activeId={activeId}
        onExpandedChange={setExpanded}
        onOpen={onOpen}
      />
    </div>
  );
}
