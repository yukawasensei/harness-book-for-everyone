import type { DirectionState } from "../project/directions.js";
import { inputBlock } from "./input-block.js";

/** 只投影当前选项；不将其他候选方向混入正式故事上下文。 */
export function directionBlock(state: DirectionState): string {
  const choice = state.selection;
  if (!choice) return inputBlock("故事方向", { status: "尚未选定方向，先调用 propose_directions，等待用户选择或明确跳过" });
  const option = state.direction_set?.options.find(o => o.option_id === choice.selected_option_id);
  return inputBlock(`故事方向${state.current_version === null ? "" : ` v${state.current_version}`}`, {
    ...(choice.skipped ? { status: "用户已明确跳过方向选择" } : { selected: option }),
    ...(choice.note ? { note: choice.note } : {}),
  }, "故事方向");
}
