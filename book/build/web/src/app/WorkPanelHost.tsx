import type { WorkspaceDiffVersion } from "@server/protocol";
import { WorkPanel, openFileTab, type OpenFileTabInput } from "@/features/workbench";

export interface OpenFileTabParams {
  projectId: string;
  path: string;
  mode: "preview" | "diff";
  base?: WorkspaceDiffVersion;
  target?: WorkspaceDiffVersion;
}

/** 挂载右侧工作面板组件。 */
export function WorkPanelHost({ projectId }: { projectId: string }) {
  return <WorkPanel projectId={projectId} />;
}

/** 通知工作面板打开文件标签（预览或对比模式）。 */
export function invokeOpenFileTab(input: OpenFileTabParams) {
  const payload: OpenFileTabInput = {
    projectId: input.projectId,
    path: input.path,
    mode: input.mode,
    ...(input.base ? { base: input.base } : {}),
    ...(input.target ? { target: input.target } : {}),
  };
  openFileTab(payload);
}
