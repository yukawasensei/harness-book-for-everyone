import type { OpenArtifactTabInput } from "./tabs";
import type { TreeNode } from "./build-tree";

export type TreeOpenAction =
  | { type: "run"; recordId: string }
  | { type: "brief" }
  | { type: "artifact"; input: OpenArtifactTabInput };

/** 文件树节点单击 → 打开动作；不可打开返回 null。 */
export function resolveTreeOpen(node: TreeNode): TreeOpenAction | null {
  if (node.kind === "run" && node.record) return { type: "run", recordId: node.record.id };
  if (node.kind === "brief") return { type: "brief" };
  if (!node.openable || !node.stage) return null;
  return {
    type: "artifact",
    input: {
      stage: node.stage,
      version: node.version === undefined ? null : node.version,
      anchor: node.anchor ?? null,
    },
  };
}
