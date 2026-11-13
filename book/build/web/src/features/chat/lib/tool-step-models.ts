export const TOOL_NAMES: Record<string, string> = {
  read_upstream: "读取上游产物",
  write_draft: "提交草稿",
  propose_directions: "提出故事方向",
  suggest_brief: "起草项目简报",
  write_scene: "提交单场剧本",
  remove_scene: "删除场次",
  write_scene_shots: "提交单场分镜",
  remove_scene_shots: "删除单场分镜",
  finalize_draft: "汇总草稿",
  read_version: "读取被评版本",
  submit_diagnosis: "提交诊断（仅参考）",
};

const STAGE_LABELS: Record<string, string> = {
  story: "故事",
  script: "剧本",
  bible: "设定集",
  board: "分镜脚本",
};

export interface ToolStepItem {
  id: string;
  name: string;
  displayName: string;
  status: "running" | "success" | "error" | "unknown";
  shortSummary?: string;
  args?: unknown;
  args_summary?: string;
  error?: string;
  result?: unknown;
  isSelfCorrectionRetry?: boolean;
  /** @deprecated 旧单一时间戳；新路径用 startedAt / endedAt */
  at?: string;
  /** 工具开始时间（ISO） */
  startedAt?: string;
  /** 工具结束时间（ISO） */
  endedAt?: string;
}

export interface ToolStepGroup {
  id: string;
  title: string;
  status: "running" | "success" | "error" | "warning";
  steps: ToolStepItem[];
  rejectedCount: number;
  duration?: string;
  selfCorrection?: { reason: string; attempts: number };
}

export type TranscriptSegment =
  | { kind: "text"; id: string; text: string }
  | { kind: "tool_group"; id: string; group: ToolStepGroup };

export type LiveRowSegment =
  | { kind: "text"; id: string; text: string; streaming?: boolean }
  | { kind: "note"; id: string; title: string; message?: string }
  | { kind: "tool_group"; id: string; group: ToolStepGroup };

export function getToolDisplayName(name: string, label?: string): string {
  if (label && label !== "工具调用" && !label.includes("/")) return label;
  if (label?.includes("/")) {
    const cnPart = label.split("/")[0].trim();
    if (cnPart) return cnPart;
  }
  return TOOL_NAMES[name] || label || name;
}

export function extractShortSummary(_name: string, input: unknown): string | undefined {
  if (input == null || input === "") return undefined;
  let rec: Record<string, unknown> | null = null;
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return undefined;
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) rec = parsed as Record<string, unknown>;
    } catch {
      const scene = trimmed.match(/"scene_id"\s*:\s*"([^"]+)"/) ?? trimmed.match(/\bscene_id\s*:\s*([A-Za-z0-9_]+)/);
      if (scene?.[1]) return scene[1];
      const shot = trimmed.match(/"shot_id"\s*:\s*"([^"]+)"/) ?? trimmed.match(/\bshot_id\s*:\s*([A-Za-z0-9_-]+)/);
      if (shot?.[1]) return shot[1];
      const stage = trimmed.match(/"stage"\s*:\s*"([^"]+)"/) ?? trimmed.match(/\bstage\s*:\s*([A-Za-z0-9_]+)/);
      if (stage?.[1]) {
        const cn = STAGE_LABELS[stage[1]] ?? stage[1];
        const ver = trimmed.match(/\bversion\s*:\s*(\d+)/);
        return ver ? `${cn} v${ver[1]}` : cn;
      }
    }
  } else if (typeof input === "object" && !Array.isArray(input)) rec = input as Record<string, unknown>;

  if (rec) {
    if (typeof rec.scene_id === "string" && rec.scene_id.trim()) return rec.scene_id.trim();
    const scene = rec.scene;
    if (scene && typeof scene === "object" && !Array.isArray(scene)) {
      const id = (scene as Record<string, unknown>).scene_id;
      if (typeof id === "string" && id.trim()) return id.trim();
    }
    if (typeof rec.shot_id === "string" && rec.shot_id.trim()) return rec.shot_id.trim();
    if (typeof rec.stage === "string" && rec.stage.trim()) {
      const cn = STAGE_LABELS[rec.stage] ?? rec.stage;
      if (rec.version !== undefined) return `${cn} v${rec.version}`;
      return cn;
    }
    if (rec.version !== undefined) return `v${rec.version}`;
  }
  return undefined;
}

export function formatToolsSummary(steps: Array<{ displayName: string }>): string {
  if (!steps.length) return "";
  const collapsed: { name: string; count: number }[] = [];
  for (const step of steps) {
    const last = collapsed[collapsed.length - 1];
    if (last && last.name === step.displayName) last.count += 1;
    else collapsed.push({ name: step.displayName, count: 1 });
  }
  return collapsed.map(item => (item.count > 1 ? `${item.name} ×${item.count}` : item.name)).join("、");
}

/** 将毫秒格式化为折叠行用时（如 2.8s）；≤0 / 无效则不显示。 */
export function formatStepDuration(ms: number | null | undefined): string | undefined {
  if (ms == null || !Number.isFinite(ms) || ms <= 0) return undefined;
  return `${(ms / 1000).toFixed(1)}s`;
}

/** 单步用时 = endedAt − startedAt；缺少或 ≤0 时不显示。 */
export function resolveStepDuration(
  step: Pick<ToolStepItem, "startedAt" | "endedAt">,
): string | undefined {
  if (!step.startedAt || !step.endedAt) return undefined;
  const start = Date.parse(step.startedAt);
  const end = Date.parse(step.endedAt);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return undefined;
  return formatStepDuration(end - start);
}

/**
 * 组用时 = max(end) − min(start)。
 * 每步优先 startedAt / endedAt；仅有旧字段 at 时把它同时当作起止兜底（多步仍可算差，单步差为 0 不显示）。
 * 只有真的拿不到起止时间才不显示；不再用整轮 run 耗时凑数。
 */
export function resolveGroupDuration(
  steps: Array<{ startedAt?: string; endedAt?: string; at?: string }>,
): string | undefined {
  const starts: number[] = [];
  const ends: number[] = [];
  for (const step of steps) {
    const startRaw = step.startedAt ?? step.at;
    const endRaw = step.endedAt ?? step.at;
    const start = startRaw ? Date.parse(startRaw) : Number.NaN;
    const end = endRaw ? Date.parse(endRaw) : Number.NaN;
    if (Number.isFinite(start)) starts.push(start);
    if (Number.isFinite(end)) ends.push(end);
  }
  if (!starts.length || !ends.length) return undefined;
  return formatStepDuration(Math.max(...ends) - Math.min(...starts));
}

export function buildStepGroupTitle(params: {
  steps: ToolStepItem[];
  status: "running" | "success" | "error" | "warning";
  rejectedCount: number;
  hasSelfCorrection?: boolean;
}): string {
  const { steps, status, rejectedCount, hasSelfCorrection } = params;
  const summary = formatToolsSummary(steps);
  if (status === "running") {
    const runningIdx = steps.findIndex(s => s.status === "running");
    const currentIdx = runningIdx >= 0 ? runningIdx : Math.max(0, steps.length - 1);
    const currentStep = steps[currentIdx];
    return `正在执行第 ${currentIdx + 1} 步 · ${currentStep?.displayName || "工具"}`;
  }
  if (hasSelfCorrection && rejectedCount > 0) {
    const tail = rejectedCount === 1 ? "其中 1 步被拒绝，已自动修正" : `其中 ${rejectedCount} 步被拒绝，已自动修正`;
    return `已完成 ${steps.length} 步 · ${summary} · ${tail}`;
  }
  if (rejectedCount > 0) {
    const tail = rejectedCount === 1 ? "其中 1 步被拒绝" : `其中 ${rejectedCount} 步被拒绝`;
    const succ = steps.filter(s => s.status === "success").length;
    return succ > 0 ? `已完成 ${succ} 步 · ${summary} · ${tail}` : `共 ${steps.length} 步 · ${summary} · ${tail}`;
  }
  return `已完成 ${steps.length} 步 · ${summary}`;
}

export const MOCK_TOOL_STEP_GROUPS: ToolStepGroup[] = [
  {
    id: "mock-group-success",
    title: "已完成 4 步 · 读取上游产物、提交单场剧本 ×3、汇总草稿",
    status: "success",
    rejectedCount: 0,
    steps: [
      { id: "m1", name: "read_upstream", displayName: "读取上游产物", status: "success", shortSummary: "故事" },
      { id: "m2", name: "write_scene", displayName: "提交单场剧本", status: "success", shortSummary: "S01" },
      { id: "m3", name: "write_scene", displayName: "提交单场剧本", status: "success", shortSummary: "S02" },
      { id: "m4", name: "write_scene", displayName: "提交单场剧本", status: "success", shortSummary: "S03" },
      { id: "m5", name: "finalize_draft", displayName: "汇总草稿", status: "success", shortSummary: "剧本" },
    ],
  },
  {
    id: "mock-group-warning",
    title: "已完成 4 步 · 读取上游产物、提交单场剧本 ×2、汇总草稿 · 其中 1 步被拒绝，已自动修正",
    status: "warning",
    rejectedCount: 1,
    selfCorrection: { reason: "台词缺少说话人", attempts: 2 },
    steps: [
      { id: "mw1", name: "read_upstream", displayName: "读取上游产物", status: "success", shortSummary: "故事" },
      { id: "mw2", name: "write_scene", displayName: "提交单场剧本", status: "error", shortSummary: "S01", error: "台词缺少说话人" },
      { id: "mw3", name: "write_scene", displayName: "提交单场剧本", status: "success", shortSummary: "S01", isSelfCorrectionRetry: true },
      { id: "mw4", name: "finalize_draft", displayName: "汇总草稿", status: "success", shortSummary: "剧本" },
    ],
  },
  {
    id: "mock-group-running",
    title: "正在执行第 2 步 · 提交单场剧本",
    status: "running",
    rejectedCount: 0,
    steps: [
      { id: "mr1", name: "read_upstream", displayName: "读取上游产物", status: "success", shortSummary: "故事" },
      { id: "mr2", name: "write_scene", displayName: "提交单场剧本", status: "running", shortSummary: "S01" },
    ],
  },
];
