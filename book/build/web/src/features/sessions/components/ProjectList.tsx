import { useId, useState, type ReactNode } from "react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { fast } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { groupProjectsByTime } from "../lib/thread-list";
import { ProjectThreadGroup } from "./ProjectThreadGroup";

/** One shared surface: hover / keyboard focus takes precedence over selection. */
export function ProjectList({ projects, selectedId, onSelect, empty, runningIndicator }: {
  projects: ProjectDetail[];
  selectedId: string;
  onSelect: (id: string) => void;
  empty: string;
  runningIndicator?: ReactNode;
}) {
  const groupId = useId();
  const reducedMotion = useReducedMotion() !== false;
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [pointerMotion, setPointerMotion] = useState(false);
  const visible = (id: string | null) => projects.some(project => project.id === id);
  const target = [focused, hovered, selectedId].find(visible);
  const animateLayout = pointerMotion && !reducedMotion;

  const groups = groupProjectsByTime(projects);

  return (
    <LayoutGroup id={groupId}>
      <ul className="relative px-panel py-2" aria-label="项目列表"
        onPointerMove={event => {
          setHovered((event.target as HTMLElement).closest<HTMLElement>("[data-project-id]")?.dataset.projectId ?? null);
          setFocused(null);
          setPointerMotion(true);
        }}
        onPointerLeave={() => setHovered(null)}
        onFocusCapture={event => {
          if (event.target.matches(":focus-visible")) {
            setFocused(event.target.closest<HTMLElement>("[data-project-id]")?.dataset.projectId ?? null);
            setPointerMotion(false);
          }
        }}
        onBlurCapture={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocused(null);
        }}
        onKeyDownCapture={event => {
          setPointerMotion(false);
          setFocused((event.target as HTMLElement).closest<HTMLElement>("[data-project-id]")?.dataset.projectId ?? null);
        }}>
        {!projects.length && <li className="text-muted-foreground px-2 py-4 text-center text-xs">{empty}</li>}
        {groups.map((group, groupIndex) => (
          <li key={group.label} className={groupIndex > 0 ? "pt-3" : undefined}>
            <div className="text-2xs font-medium text-muted-foreground px-2 pb-1 select-none">
              {group.label}
            </div>
            <ul className="space-y-0.5">
              {group.projects.map(project => (
                <ProjectThreadGroup key={project.id} project={project} selected={selectedId === project.id}
                  onSelect={() => onSelect(project.id)} runningIndicator={runningIndicator}
                  highlight={target === project.id ? (
                    <motion.span aria-hidden="true" data-project-highlight="true" data-highlight-project={project.id}
                      className={cn(
                        "pointer-events-none absolute inset-0 rounded-md",
                        project.id === selectedId ? "bg-primary/12 ring-1 ring-primary/25" : "bg-accent/60",
                      )}
                      initial={false} layout={!reducedMotion} layoutId={reducedMotion ? undefined : "project-highlight"}
                      transition={animateLayout ? fast : { duration: 0 }} />
                  ) : null}
                />
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </LayoutGroup>
  );
}
