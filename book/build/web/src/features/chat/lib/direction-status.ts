import type { Stage } from "../../../../../src/contracts/index.js";
import type { DirectionSelection } from "../../../../../src/contracts/directions.js";
import type { DirectionDecision } from "../../../../../src/project/directions.js";
import type { TimelineItem } from "../../../../../src/server/protocol.js";

export interface DirectionStatusInfo {
  label: string;
  variant: "outline" | "secondary";
  readOnly: boolean;
}

export function getDirectionStatus(params: {
  selection?: DirectionDecision | null;
  isReplaced?: boolean;
}): DirectionStatusInfo {
  const { selection, isReplaced } = params;
  if (isReplaced) {
    return { label: "已被新方向集替代", variant: "secondary", readOnly: true };
  }
  if (selection?.skipped) {
    const label = selection.note ? "已跳过（附意见）" : "已跳过";
    return { label, variant: "secondary", readOnly: true };
  }
  if (selection?.selected_option_id) {
    const label = selection.note
      ? `已选 ${selection.selected_option_id}（附意见）`
      : `已选 ${selection.selected_option_id}`;
    return { label, variant: "secondary", readOnly: true };
  }
  return { label: "待选择", variant: "outline", readOnly: false };
}

export function buildDirectionSelection(params: {
  selectedId?: string | null;
  note?: string;
  skip?: boolean;
}): DirectionSelection {
  const trimmedNote = params.note?.trim();
  const noteObj = trimmedNote ? { note: trimmedNote } : {};
  if (params.skip) {
    return { skip: true, ...noteObj };
  }
  if (!params.selectedId) {
    throw new Error("请先选择一个故事方向");
  }
  return { option_id: params.selectedId, ...noteObj };
}

export function isFirstDirectionNote(items: TimelineItem[], currentItem: TimelineItem): boolean {
  if (currentItem.kind !== "assistant_note" || typeof currentItem.direction_set !== "number") return false;
  const first = items.find(
    i => i.kind === "assistant_note" && i.direction_set === currentItem.direction_set,
  );
  return first?.id === currentItem.id;
}

export function findReviewDecision(items: TimelineItem[], stage: Stage, version: number) {
  for (let i = items.length - 1; i >= 0; i -= 1) {
    const item = items[i];
    if (item.kind === "review_decision" && item.stage === stage && item.version === version) {
      return item;
    }
  }
  return undefined;
}
