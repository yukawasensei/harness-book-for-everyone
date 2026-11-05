import type { LucideIcon } from "lucide-react";
import { BookOpen, Clapperboard, ClipboardList, LayoutGrid, ScrollText, Users } from "lucide-react";
import type { Stage } from "../../../../../src/contracts/index.js";

export const stageIcons: Record<Stage, LucideIcon> = {
  story: BookOpen,
  script: ScrollText,
  bible: Users,
  board: Clapperboard,
};

export const OverviewIcon = LayoutGrid;
export const BriefIcon = ClipboardList;
