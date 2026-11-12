import { useState } from "react";
import { usePanelRef } from "@/components/ui/resizable";
import { useShellLayout } from "@/app/shell-layout";
import { planArtifactTreeExpand, TREE_EXPANDED_PX } from "../lib/tree-expand-plan";

function nextFrame(): Promise<void> {
  return new Promise(resolve => {
    requestAnimationFrame(() => resolve());
  });
}

/**
 * 工作台正文与文件树两个面板的开合。空间不够时按 planArtifactTreeExpand 退让：
 * 先请外壳收起项目栏，仍不够则以抽屉浮出文件树。
 */
export function useArtifactTreePanel() {
  const contentRef = usePanelRef();
  const treeRef = usePanelRef();
  const shell = useShellLayout();
  /** 首次默认收起；用户展开后由面板状态记住，不另加持久化。 */
  const [treeCollapsed, setTreeCollapsed] = useState(true);
  const [treeSheetOpen, setTreeSheetOpen] = useState(false);

  function measurePanels() {
    return {
      contentWidthPx: contentRef.current?.getSize().inPixels ?? 0,
      treeWidthPx: treeRef.current?.getSize().inPixels ?? 0,
    };
  }

  function expandTreeInline() {
    const panel = treeRef.current;
    if (!panel) {
      setTreeCollapsed(false);
      return;
    }
    panel.expand();
    if (panel.getSize().inPixels < TREE_EXPANDED_PX) panel.resize(TREE_EXPANDED_PX);
  }

  async function setTreeOpen(open: boolean) {
    if (!open) {
      setTreeSheetOpen(false);
      const panel = treeRef.current;
      if (!panel) {
        setTreeCollapsed(true);
        return;
      }
      panel.collapse();
      return;
    }

    setTreeSheetOpen(false);
    let sizes = measurePanels();
    let plan = planArtifactTreeExpand({
      ...sizes,
      sessionsCollapsed: shell?.sessionsCollapsed ?? true,
    });

    if (plan === "collapse-sessions") {
      shell?.collapseSessions();
      await nextFrame();
      await nextFrame();
      sizes = measurePanels();
      plan = planArtifactTreeExpand({
        ...sizes,
        sessionsCollapsed: true,
      });
    }

    if (plan === "sheet") {
      setTreeSheetOpen(true);
      setTreeCollapsed(true);
      return;
    }

    expandTreeInline();
  }

  return { contentRef, treeRef, treeCollapsed, setTreeCollapsed, treeSheetOpen, setTreeSheetOpen, setTreeOpen };
}
