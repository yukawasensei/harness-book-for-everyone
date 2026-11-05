import type { Artifacts, Stage } from "../../../../../src/contracts/index.js";
import type { RunRecordSummary, ProjectDetail } from "../../../../../src/server/protocol.js";
import type { StageState } from "../../../../../src/workflow/index.js";
import {
  statusLabel,
  type ProcessStatus,
  type StatusIndicatorValue,
} from "@/components/common/StatusIndicator";
import { PROCESS_STAGES } from "@/features/artifacts";
import { runSearchText, RUNS_FOLDER_ID } from "./run-tree";
import { stageChildren } from "./build-tree-children";

export type TreeNodeKind =
  | "brief"
  | "run"
  | "run-notice"
  | "stage"
  | "folder"
  | "version"
  | "scene"
  | "bible-entry"
  | "shot";

export const BRIEF_NODE_ID = "brief" as const;

export type TreeNode = {
  id: string;
  kind: TreeNodeKind;
  label: string;
  /** 工序 / 审阅状态枚举，展示交给 StatusIndicator */
  status?: StatusIndicatorValue;
  stage?: Stage;
  version?: number | null;
  anchor?: string | null;
  /** 单击是否打开标签 */
  openable: boolean;
  children?: TreeNode[];
  expandable?: boolean;
  record?: RunRecordSummary;
};

export type ArtifactTreeContents = {
  script?: Artifacts["script"] | null;
  bible?: Artifacts["bible"] | null;
  board?: Artifacts["board"] | null;
};

/** 当前查看版本 = 采用版；否则最新待审；再否则最新版。 */
export function viewingVersion(state: StageState | undefined): number | null {
  if (!state?.versions.length) return null;
  if (state.adopted_version != null) return state.adopted_version;
  for (let i = state.versions.length - 1; i >= 0; i -= 1) {
    const version = state.versions[i];
    const status = state.reviews?.[version]?.status ?? "pending";
    if (status === "pending") return version;
  }
  return state.versions.at(-1) ?? null;
}

/** 从场次 heading「外景·旧候船亭·傍晚」取地点简称。 */
export function locationShort(heading: string): string {
  const parts = heading.split(/[·•]/).map(part => part.trim()).filter(Boolean);
  return parts.length >= 2 ? parts[1]! : heading.trim();
}

export function processStatusForStage(
  project: ProjectDetail | null,
  stage: Stage,
): ProcessStatus {
  if (!project) return "locked";
  if (project.running?.stage === stage) return "running";
  return project.stages[stage]?.status ?? "locked";
}

/** 产物数据 → 文件树根节点（项目简报 + 四道工序）。 */
export function buildTree(
  project: ProjectDetail | null,
  contents: ArtifactTreeContents = {},
): TreeNode[] {
  const hasBrief = project?.brief?.current_version != null;
  const briefNode: TreeNode = {
    id: BRIEF_NODE_ID,
    kind: "brief",
    label: hasBrief ? "项目简报" : "项目简报 · 未填写",
    openable: true,
  };
  const stages = PROCESS_STAGES.map(({ stage, label }, index) => {
    const state = project?.stages?.[stage];
    const status: StatusIndicatorValue = {
      kind: "process",
      status: processStatusForStage(project, stage),
    };
    return {
      id: `stage:${stage}`,
      kind: "stage" as const,
      label: `${String(index + 1).padStart(2, "0")} ${label}`,
      status,
      stage,
      version: null,
      anchor: null,
      openable: true,
      children: stageChildren(stage, state, contents),
    };
  });
  return [briefNode, ...stages];
}

function nodeMatches(node: TreeNode, query: string): boolean {
  const statusText = node.status ? statusLabel(node.status) : "";
  const hay = `${node.label} ${statusText} ${runSearchText(node)}`.toLowerCase();
  return hay.includes(query);
}

/** 按名称/编号过滤，保留匹配节点的祖先。 */
export function filterTree(nodes: TreeNode[], rawQuery: string): TreeNode[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return nodes;

  function walk(list: TreeNode[]): TreeNode[] {
    const kept: TreeNode[] = [];
    for (const node of list) {
      const children = node.children ? walk(node.children) : undefined;
      if (nodeMatches(node, query) || (children && children.length > 0)) {
        kept.push({
          ...node,
          children: nodeMatches(node, query) ? node.children : children,
        });
      }
    }
    return kept;
  }
  return walk(nodes);
}

/** 展开后可见的扁平节点序列（含目录）。 */
export function flattenVisible(nodes: TreeNode[], expanded: ReadonlySet<string>): TreeNode[] {
  const out: TreeNode[] = [];
  function walk(list: TreeNode[]) {
    for (const node of list) {
      out.push(node);
      if (node.children?.length && expanded.has(node.id)) walk(node.children);
    }
  }
  walk(nodes);
  return out;
}

export function defaultExpandedIds(nodes: TreeNode[]): string[] {
  const ids: string[] = [];
  for (const node of nodes) {
    if (node.id === RUNS_FOLDER_ID) continue;
    ids.push(node.id);
    for (const child of node.children ?? []) {
      if (child.kind === "folder") ids.push(child.id);
    }
  }
  return ids;
}

export function isFolder(node: TreeNode): boolean { return Boolean(node.expandable || node.children?.length); }
