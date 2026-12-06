import type { ReactNode } from "react";
import type { WorkspaceProject } from "@server/protocol";
import { cn } from "@/lib/utils";
import { groupProjectsByTime } from "../lib/project-groups";
import { ProjectRow } from "./ProjectRow";

export function ProjectList({
  projects,
  selectedId,
  onSelect,
  onRename,
  onDelete,
  empty,
  runningIndicator,
}: {
  projects: readonly WorkspaceProject[];
  selectedId: string;
  onSelect: (id: string) => void;
  onRename?: (id: string, title: string) => Promise<void> | void;
  onDelete?: (id: string) => Promise<void> | void;
  empty: string;
  runningIndicator?: ReactNode;
}) {
  const groups = groupProjectsByTime(projects);

  return (
    <ul className="space-y-2 px-2 py-2.5" aria-label="项目列表">
      {!projects.length ? (
        <li className="text-muted-foreground px-2 py-4 text-center text-xs">{empty}</li>
      ) : null}
      {groups.map((group, index) => (
        <li
          key={group.label}
          className={cn(index > 0 && "border-hairline border-t pt-2.5")}
        >
          <div className="text-2xs text-muted-foreground px-2.5 pb-1 font-medium select-none">
            {group.label}
          </div>
          <ul className="space-y-0.5">
            {group.projects.map(project => (
              <ProjectRow
                key={project.id}
                project={project}
                selected={selectedId === project.id}
                onSelect={() => onSelect(project.id)}
                onRename={onRename}
                onDelete={onDelete}
                runningIndicator={runningIndicator}
              />
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
