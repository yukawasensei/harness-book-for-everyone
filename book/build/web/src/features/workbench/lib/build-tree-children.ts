import type { Artifacts, Stage } from "../../../../../src/contracts/index.js";
import type { ReviewStatus, StageState } from "../../../../../src/workflow/index.js";
import type { StatusIndicatorValue } from "@/components/common/StatusIndicator";
import { locationShort, viewingVersion, type ArtifactTreeContents, type TreeNode } from "./build-tree";

function versionStatus(state: StageState, version: number): StatusIndicatorValue {
  const status: ReviewStatus = state.reviews?.[version]?.status
    ?? (state.adopted_version === version ? "adopted" : "pending");
  return { kind: "review", status };
}

function bibleChildren(bible: Artifacts["bible"], view: number): TreeNode[] {
  const groups = [
    ["characters", "角色", bible.characters],
    ["props", "道具", bible.props],
    ["locations", "场景", bible.locations],
  ] as const;
  return groups.map(([key, label, entries]) => ({
    id: `bible/group:${key}`,
    kind: "folder" as const,
    label,
    openable: false,
    children: entries.map(entry => ({
      id: `bible/entry:${entry.id}`,
      kind: "bible-entry" as const,
      label: `${entry.name} ${entry.id}`,
      stage: "bible" as const,
      version: view,
      anchor: entry.id,
      openable: true,
    })),
  }));
}

function boardChildren(board: Artifacts["board"], view: number): TreeNode[] {
  const sceneIds = [...new Set(board.shots.map(shot => shot.scene_id))];
  return sceneIds.map(sceneId => ({
    id: `board/scene:${sceneId}`,
    kind: "folder" as const,
    label: sceneId,
    openable: false,
    children: board.shots
      .filter(shot => shot.scene_id === sceneId)
      .map(shot => ({
        id: `board/shot:${shot.shot_id}`,
        kind: "shot" as const,
        label: shot.shot_id,
        stage: "board" as const,
        version: view,
        anchor: shot.shot_id,
        openable: true,
      })),
  }));
}

function contentChildren(
  stage: Stage,
  view: number | null,
  contents: ArtifactTreeContents,
): TreeNode[] {
  if (view == null) return [];
  if (stage === "script" && contents.script?.scenes?.length) {
    return contents.script.scenes.map(scene => ({
      id: `${stage}/scene:${scene.scene_id}`,
      kind: "scene" as const,
      label: `${scene.scene_id} ${locationShort(scene.heading)}`,
      stage,
      version: view,
      anchor: scene.scene_id,
      openable: true,
    }));
  }
  if (stage === "bible" && contents.bible) return bibleChildren(contents.bible, view);
  if (stage === "board" && contents.board?.shots?.length) {
    return boardChildren(contents.board, view);
  }
  return [];
}

export function stageChildren(
  stage: Stage,
  state: StageState | undefined,
  contents: ArtifactTreeContents,
): TreeNode[] {
  if (!state?.versions.length) return [];
  const view = viewingVersion(state);
  return [
    {
      id: `${stage}/versions`,
      kind: "folder",
      label: "版本",
      openable: false,
      children: state.versions.map(version => ({
        id: `${stage}/v${version}`,
        kind: "version" as const,
        label: `v${version}`,
        status: versionStatus(state, version),
        stage,
        version,
        anchor: null,
        openable: true,
      })),
    },
    ...contentChildren(stage, view, contents),
  ];
}
