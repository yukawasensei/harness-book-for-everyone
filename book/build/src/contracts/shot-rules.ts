export const SHOT_PURPOSE_MAX_LENGTH = 120;
/** 本实验的单镜预算，非影视通用标准：允许短反应镜头与较长停顿，超长动作须拆镜。 */
export const SHOT_DURATION_LIMITS = { min: 1, max: 30 } as const;

/** 可信边界的轻量显式字段检查；不推测动作语义，不修改输入。 */
export function validateShotFields(shots: unknown, requirePurpose: boolean): void {
  if (!Array.isArray(shots)) return; // 结构错误交给 schema。
  const issues: string[] = [];
  for (const shot of shots) {
    if (!shot || typeof shot !== "object") continue;
    if ((requirePurpose || shot.purpose !== undefined) && (typeof shot.purpose !== "string" || !shot.purpose.trim() || Array.from(shot.purpose).length > SHOT_PURPOSE_MAX_LENGTH)) {
      issues.push(`${shot.shot_id ?? "镜头"} purpose 须为 1–120 个字符的非空短句；请说明这一镜向观众传递的信息或情绪`);
    }
    if (typeof shot.duration_s === "number" && (!Number.isFinite(shot.duration_s) || shot.duration_s < SHOT_DURATION_LIMITS.min || shot.duration_s > SHOT_DURATION_LIMITS.max)) {
      issues.push(`${shot.shot_id ?? "镜头"} duration_s 须为 1–30 秒（含边界）；请调整时长或拆分镜头，使动作量适配时长`);
    }
  }
  if (issues.length) throw new Error(`分镜 schema 不合规：${issues.join("；")}`);
}

export function boardShots(value: unknown): unknown {
  return value && typeof value === "object" ? (value as { shots?: unknown }).shots : undefined;
}

// 仅识别常见运镜词和相邻运镜之间的顺序标记，不判断物理可行性或艺术质量。
const MOTION_WORDS = /推近|推进|推镜|拉远|拉镜|横移|侧移|平移|环绕|绕拍|摇镜|摇摄|左摇|右摇|上摇|下摇|跟拍|跟随|升高|上升|下降|俯冲|变焦|\b(?:push[ -]?in|pull[ -]?out|dolly[ -]?(?:in|out)|pan|tilt|truck|orbit|crane|zoom)\b/gi;
const ORDER_MARKER = /→|->|再|然后|随后|接着|继而|之后|后|\bthen\b/i;

export function cameraWarnings(shots: { shot_id: string; camera: string }[]): string[] {
  return shots.flatMap(shot => {
    const moves = Array.from(shot.camera.matchAll(MOTION_WORDS));
    const unordered = moves.slice(1).some((move, index) => {
      const previous = moves[index];
      return !ORDER_MARKER.test(shot.camera.slice(previous.index + previous[0].length, move.index));
    });
    return unordered ? [`警告：${shot.shot_id} camera 组合运镜未逐段标明顺序；请用“先…再…”或“→”连接相邻运镜，并人工检查可行性。`] : [];
  });
}
