import { useState } from "react";
import { planArtifactTreeExpand } from "../lib/tree-expand-plan";

/** The tree is always a Sheet, independent of shell widths and collapse state. */
export function useArtifactTreePanel() {
  const [treeSheetOpen, setTreeOpen] = useState(false);
  return { treeSheetOpen, setTreeOpen, presentation: planArtifactTreeExpand() };
}
