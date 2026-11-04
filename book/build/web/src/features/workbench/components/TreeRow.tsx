import {
  Clapperboard, FileText, Folder, FolderOpen, BookOpen, ScrollText, Users,
} from "lucide-react";
import type { Stage } from "../../../../../src/contracts/index.js";
import { StatusIndicator } from "@/components/common/StatusIndicator";
import { cn } from "@/lib/utils";
import { stageIcons } from "../lib/stage-icons";
import type { TreeNode } from "../lib/build-tree";

function NodeIcon({ node, expanded }: { node: TreeNode; expanded: boolean }) {
  if (node.kind === "stage" && node.stage) {
    const Icon = stageIcons[node.stage as Stage];
    return <Icon className="text-muted-foreground size-3.5 shrink-0" aria-hidden />;
  }
  if (node.kind === "folder") {
    const Icon = expanded ? FolderOpen : Folder;
    return <Icon className="text-muted-foreground size-3.5 shrink-0" aria-hidden />;
  }
  if (node.kind === "shot") {
    return <Clapperboard className="text-muted-foreground size-3.5 shrink-0" aria-hidden />;
  }
  if (node.kind === "scene") {
    return <ScrollText className="text-muted-foreground size-3.5 shrink-0" aria-hidden />;
  }
  if (node.kind === "bible-entry") {
    return <Users className="text-muted-foreground size-3.5 shrink-0" aria-hidden />;
  }
  if (node.kind === "version") {
    return <BookOpen className="text-muted-foreground size-3.5 shrink-0" aria-hidden />;
  }
  return <FileText className="text-muted-foreground size-3.5 shrink-0" aria-hidden />;
}

export function TreeRow({
  node,
  depth,
  expanded,
  active,
  focused,
  onToggle,
  onOpen,
  onFocus,
}: {
  node: TreeNode;
  depth: number;
  expanded: boolean;
  active: boolean;
  focused: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onFocus: () => void;
}) {
  const hasChildren = Boolean(node.children?.length);
  const pad = Math.min(depth, 8);

  return (
    <div
      role="treeitem"
      id={`treeitem-${node.id}`}
      tabIndex={focused ? 0 : -1}
      aria-expanded={hasChildren ? expanded : undefined}
      aria-selected={active || focused}
      aria-level={depth + 1}
      data-tree-id={node.id}
      data-depth={pad}
      className={cn(
        "hover:bg-accent/50 flex w-full cursor-default items-center gap-1 rounded-md px-1.5 py-1 text-left text-[13px] outline-none",
        active && "bg-accent text-accent-foreground",
        focused && !active && "ring-ring ring-1",
        depthClass(pad),
      )}
      onClick={event => {
        event.stopPropagation();
        onFocus();
        if (hasChildren && !node.openable) onToggle();
        else if (node.openable) onOpen();
        else if (hasChildren) onToggle();
      }}
      onDoubleClick={event => {
        event.stopPropagation();
        if (hasChildren) onToggle();
      }}
      onFocus={onFocus}
    >
      <NodeIcon node={node} expanded={expanded} />
      <span className="min-w-0 flex-1 truncate">{node.label}</span>
      {node.status ? (
        <StatusIndicator value={node.status} className="ml-auto shrink-0" />
      ) : null}
    </div>
  );
}

function depthClass(depth: number): string {
  switch (depth) {
    case 0: return "pl-1";
    case 1: return "pl-3";
    case 2: return "pl-5";
    case 3: return "pl-7";
    case 4: return "pl-9";
    default: return "pl-11";
  }
}
