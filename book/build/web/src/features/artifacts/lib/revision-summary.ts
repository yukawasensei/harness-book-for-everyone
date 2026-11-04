import type { SceneChanges, Stage } from "../../../../../src/contracts/index.js";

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

/**
 * 交稿卡改动摘要行。
 * 故事/设定集：基于 vN 修改 或 首版；剧本/分镜板：场号变更或首版。
 * 数据来自 VersionMetadata.revision（SceneChanges：revise_from / resubmitted / reused / removed）。
 */
export function reviewCardSummaryLines(
  stage: Stage,
  revision?: SceneChanges | null,
): string[] {
  if (stage === "story" || stage === "bible") {
    return revision?.revise_from != null
      ? [`基于 v${revision.revise_from} 修改`]
      : ["首版"];
  }
  if (!revision || revision.revise_from == null) return ["首版"];
  const lines = revisionChangeLines(revision);
  return lines.length ? lines : ["没有条目变动"];
}

/** 有来源版本时可开对比视图。 */
export function canCompareRevision(revision?: SceneChanges | null): boolean {
  return revision != null && revision.revise_from != null;
}
