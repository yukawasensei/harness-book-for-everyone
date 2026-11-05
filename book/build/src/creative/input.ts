import { briefInput } from '../contracts/brief-input.js';
import { schemas, STAGES } from '../contracts/index.js';
import type { CreativeCase } from './cases.js';
export const DELIVERY = '交付长度：四拍故事；1–3 场剧本；至多两位角色、一个地点；2–6 镜，每镜 1–30 秒，总长对齐简报。只交文字，不生成媒体。';
export function confirmedInput(spec: CreativeCase) {
  return `点子：${spec.idea}\n已确认约束：${JSON.stringify(briefInput(spec.brief))}\n${DELIVERY}`;
}
export function singlePrompt(spec: CreativeCase) {
  return `${confirmedInput(spec)}\n一次产出完整 JSON 对象，顶层仅含 story、script、bible、board，不加解释或围栏。各字段遵循以下相同四工序契约：\n`
    + STAGES.map(stage => `${stage}: ${JSON.stringify(schemas[stage])}`).join('\n')
    + '\n场号从 S01 连续；实体 ID 从 C01/P01/L01 连续，appears_in 使用存在场号；镜号 S01-01 起连续。固定描述 12–160 字，不含剧情词。'
    + '\nboard 用 shot-v2，purpose 必填，shot_part 12–500 字且不含实体编号或保留标记。injected_ids 按地点、角色、道具排列。'
    + '\nfinal_prompt 必须依次原样拼接：[镜头] shot_part、[场景] 名称：description、每个[角色] 名称：appearance、每个[道具] 名称：description、[风格]、适用[例外]、[规格]。风格与例外格式如下。';
}
