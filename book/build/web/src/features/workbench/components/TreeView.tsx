import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { ScrollArea } from "@/components/ui/scroll-area";
import { flattenVisible, isFolder, type TreeNode } from "../lib/build-tree";
import type { OpenArtifactTabInput } from "../lib/tabs";
import { TreeRow } from "./TreeRow";

function parentIdOf(id: string, nodes: TreeNode[]): string | null {
  let found: string | null | undefined;
  function walk(list: TreeNode[], parent: string | null) {
    for (const node of list) {
      if (found !== undefined) return;
      if (node.id === id) {
        found = parent;
        return;
      }
      if (node.children) walk(node.children, node.id);
    }
  }
  walk(nodes, null);
  return found ?? null;
}

export function TreeView({
  nodes,
  expanded,
  activeId,
  onExpandedChange,
  onOpen,
  onOpenRun,
}: {
  nodes: TreeNode[];
  expanded: Set<string>;
  activeId: string | null;
  onExpandedChange: (next: Set<string>) => void;
  onOpen: (input: OpenArtifactTabInput) => void;
  onOpenRun?: (recordId: string) => void;
}) {
  const visible = useMemo(() => flattenVisible(nodes, expanded), [nodes, expanded]);
  const [focusedId, setFocusedId] = useState<string | null>(null);

  useEffect(() => {
    if (focusedId && visible.some(node => node.id === focusedId)) return;
    setFocusedId(activeId && visible.some(node => node.id === activeId)
      ? activeId
      : visible[0]?.id ?? null);
  }, [visible, activeId, focusedId]);

  function toggle(id: string) {
    const next = new Set(expanded);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onExpandedChange(next);
  }

  function openNode(node: TreeNode) {
    if (node.kind === "run" && node.record) { onOpenRun?.(node.record.id); return; }
    if (!node.openable || !node.stage) return;
    onOpen({
      stage: node.stage,
      version: node.version === undefined ? null : node.version,
      anchor: node.anchor ?? null,
    });
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!focusedId) return;
    const index = visible.findIndex(node => node.id === focusedId);
    if (index < 0) return;
    const node = visible[index]!;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = visible[Math.min(visible.length - 1, index + 1)];
      if (next) setFocusedId(next.id);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const prev = visible[Math.max(0, index - 1)];
      if (prev) setFocusedId(prev.id);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      if (isFolder(node) && !expanded.has(node.id)) toggle(node.id);
      else if (node.children?.length) {
        const child = node.children?.[0];
        if (child) setFocusedId(child.id);
      }
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (isFolder(node) && expanded.has(node.id)) toggle(node.id);
      else {
        const parent = parentIdOf(node.id, nodes);
        if (parent) setFocusedId(parent);
      }
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (node.openable) openNode(node);
      else if (isFolder(node)) toggle(node.id);
    }
  }

  return (
    <ScrollArea className="@container min-h-0 min-w-0 flex-1">
      <div
        role="tree"
        aria-label="产物文件树"
        className="min-w-0 space-y-0.5 overflow-x-hidden p-1.5 outline-none"
        tabIndex={0}
        onKeyDown={onKeyDown}
      >
        <TreeBranch
          nodes={nodes}
          depth={0}
          expanded={expanded}
          activeId={activeId}
          focusedId={focusedId}
          onToggle={toggle}
          onOpen={openNode}
          onFocus={setFocusedId}
        />
      </div>
    </ScrollArea>
  );
}

function TreeBranch({
  nodes,
  depth,
  expanded,
  activeId,
  focusedId,
  onToggle,
  onOpen,
  onFocus,
}: {
  nodes: TreeNode[];
  depth: number;
  expanded: Set<string>;
  activeId: string | null;
  focusedId: string | null;
  onToggle: (id: string) => void;
  onOpen: (node: TreeNode) => void;
  onFocus: (id: string) => void;
}) {
  return (
    <>
      {nodes.map(node => {
        const isExpanded = expanded.has(node.id);
        const hasChildren = isFolder(node);
        const row = (
          <TreeRow
            node={node}
            depth={depth}
            expanded={isExpanded}
            active={activeId === node.id}
            focused={focusedId === node.id}
            onToggle={() => onToggle(node.id)}
            onOpen={() => onOpen(node)}
            onFocus={() => onFocus(node.id)}
          />
        );
        if (!hasChildren) return <div key={node.id}>{row}</div>;
        return (
          <Collapsible
            key={node.id}
            open={isExpanded}
            onOpenChange={open => {
              if (open !== isExpanded) onToggle(node.id);
            }}
          >
            {row}
            <CollapsibleContent>
              <TreeBranch
                nodes={node.children ?? []}
                depth={depth + 1}
                expanded={expanded}
                activeId={activeId}
                focusedId={focusedId}
                onToggle={onToggle}
                onOpen={onOpen}
                onFocus={onFocus}
              />
            </CollapsibleContent>
          </Collapsible>
        );
      })}
    </>
  );
}
