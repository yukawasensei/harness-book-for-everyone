import {
  Clapperboard, ClipboardList, FileText, Folder, FolderOpen, BookOpen, ScrollText, Users,
} from "lucide-react";
import type { Stage } from "../../../../../src/contracts/index.js";
import { RunStatus } from "@/features/runs";
import { StatusIndicator } from "@/components/common/StatusIndicator";
import { TreeRow as CommonTreeRow } from "@/components/common/TreeRow";
import { stageIcons } from "../lib/stage-icons";
import { isFolder, type TreeNode } from "../lib/build-tree";

function NodeIcon({ node, expanded }: { node: TreeNode; expanded: boolean }) {
  if (node.kind === "brief") {
    return <ClipboardList className="text-muted-foreground size-3.5 shrink-0" aria-hidden />;
  }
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
  const hasChildren = isFolder(node);
  const pad = Math.min(depth, 8);

  return (
    <CommonTreeRow
      // focused 只用于 roving tabindex；视觉焦点环交给 focus-visible，避免打开面板就圈住首行
      active={active} focused={false} depth={depth} className="min-h-list-row"
      role="treeitem"
      id={`treeitem-${node.id}`}
      tabIndex={focused ? 0 : -1}
      aria-expanded={hasChildren ? expanded : undefined}
      aria-selected={active}
      aria-level={depth + 1}
      data-tree-id={node.id}
      data-depth={pad}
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
      {node.kind === "run" && node.label.includes(" · ") ? (
        (() => {
          const [stageName, timeText] = node.label.split(" · ");
          return (
            <>
              <span className="sr-only">{node.label}</span>
              <span aria-hidden="true" className="flex min-w-0 flex-1 items-center gap-1" title={node.label}>
                <span className="shrink-0">{stageName}</span>
                <span className="min-w-0 truncate text-muted-foreground text-2xs">· {timeText}</span>
              </span>
            </>
          );
        })()
      ) : (
        <span className="min-w-0 flex-1 truncate">{node.label}</span>
      )}
      {node.record && <RunStatus reason={node.record.stop_reason} hasErrors={node.record.has_errors} compact />}
      {node.status ? (
        <StatusIndicator value={node.status} showLabel="auto" className="ml-auto shrink-0" />
      ) : null}
    </CommonTreeRow>
  );
}
