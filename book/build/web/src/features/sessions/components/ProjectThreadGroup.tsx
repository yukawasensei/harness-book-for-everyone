import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { StatusIndicator } from "@/components/common/StatusIndicator";
import { TreeRow } from "@/components/common/TreeRow";
import { Button } from "@/components/ui/button";
import { displayProjectTitle } from "../lib/display-project-title";
import { projectStatus } from "../lib/thread-list";

/** 左栏项目行：点选即进入该项目主线对话。 */
export function ProjectThreadGroup({ project, selected, onSelect }: {
  project: ProjectDetail; selected: boolean; onSelect: () => void;
}) {
  return (
    <li>
      <TreeRow asChild active={selected} data-project-item="true" className="w-full">
        <Button variant="ghost" className="h-auto w-full min-w-0 justify-start" onClick={onSelect}
          aria-current={selected ? "page" : undefined}>
          <span className="min-w-0 flex-1 truncate font-semibold text-foreground text-ui">
            {displayProjectTitle(project.title || "未命名项目")}
          </span>
          <StatusIndicator value={{ kind: "process", status: projectStatus(project) }} showLabel={false} className="shrink-0" />
        </Button>
      </TreeRow>
    </li>
  );
}
