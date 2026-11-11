import type { SceneChanges, Stage } from "../../../../../src/contracts/index.js";

/** 与右栏 ReviewPanel 同源：provenance.generated_by === "reassemble"。 */
export const PROGRAM_ASSEMBLED_SUMMARY = "由程序拼装，未调用模型";

/** 剧本/分镜板：重交、沿用、删除场号行（仅含有条目的类别）。 */
export function revisionChangeLines(revision: SceneChanges): string[] {
  const parts = [
    ["重交", revision.resubmitted],
    ["沿用", revision.reused],
    ["删除", revision.removed],
  ] as const;
  return parts
    .filter(([, ids]) => ids.length > 0)
    .map(([label, ids]) => `${label} ${ids.join("、")}`);
}

export type ReviewCardSummaryOptions = {
  /** 交稿版本号；仅 v1（或未传）在无改稿摘要时标「首版」。 */
  version?: number;
  /** 来自 project.provenance[stage][version].generated_by === "reassemble"。 */
  programAssembled?: boolean;
};

/**
 * 交稿卡改动摘要行。
 * 故事/设定集：基于 vN 修改 或 首版；剧本/分镜板：场号变更、程序拼装或首版。
 * 数据来自 VersionMetadata.revision；拼装标记来自 provenance.generated_by。
 * 仅 v1 显示「首版」；v2+ 无摘要时，有拼装标记则显示 PROGRAM_ASSEMBLED_SUMMARY，否则不显示。
 */
export function reviewCardSummaryLines(
  stage: Stage,
  revision?: SceneChanges | null,
  options?: ReviewCardSummaryOptions,
): string[] {
  const firstEdition = options?.version === undefined || options.version <= 1;
  const noSummaryFallback = (): string[] => {
    if (firstEdition) return ["首版"];
    if (options?.programAssembled) return [PROGRAM_ASSEMBLED_SUMMARY];
    return [];
  };

  if (stage === "story" || stage === "bible") {
    return revision?.revise_from != null
      ? [`基于 v${revision.revise_from} 修改`]
      : noSummaryFallback();
  }
  if (!revision || revision.revise_from == null) return noSummaryFallback();
  const lines = revisionChangeLines(revision);
  return lines.length ? lines : ["没有条目变动"];
}

/** 有来源版本时可开对比视图。 */
export function canCompareRevision(revision?: SceneChanges | null): boolean {
  return revision != null && revision.revise_from != null;
}
