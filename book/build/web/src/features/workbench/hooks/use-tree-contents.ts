import { useEffect, useMemo, useState } from "react";
import type { Artifacts, Stage } from "../../../../../src/contracts/index.js";
import type { ProjectDetail } from "../../../../../src/server/protocol.js";
import { endpoints } from "@/lib/api";
import {
  viewingVersion,
  type ArtifactTreeContents,
} from "../lib/build-tree";

const CONTENT_STAGES = ["script", "bible", "board"] as const satisfies readonly Stage[];

/** 按各工序「当前查看版本」拉取剧本/设定集/分镜内容，供文件树展开。 */
export function useTreeContents(projectId: string, project: ProjectDetail | null) {
  const [contents, setContents] = useState<ArtifactTreeContents>({});
  const versionsKey = useMemo(() => {
    if (!project) return "";
    return CONTENT_STAGES
      .map(stage => `${stage}:${viewingVersion(project.stages[stage]) ?? "-"}`)
      .join("|");
  }, [project]);

  useEffect(() => {
    if (!projectId || !versionsKey) {
      setContents({});
      return;
    }
    const targets = versionsKey.split("|").flatMap(part => {
      const [stage, raw] = part.split(":");
      if (!CONTENT_STAGES.includes(stage as typeof CONTENT_STAGES[number])) return [];
      if (!raw || raw === "-") return [];
      const version = Number(raw);
      if (!Number.isFinite(version)) return [];
      return [{ stage: stage as typeof CONTENT_STAGES[number], version }];
    });

    const controller = new AbortController();
    void (async () => {
      const next: ArtifactTreeContents = {};
      await Promise.all(targets.map(async ({ stage, version }) => {
        try {
          const value = await endpoints.projects.stageVersion(
            projectId,
            stage,
            version,
            controller.signal,
          );
          if (stage === "script") next.script = value as Artifacts["script"];
          else if (stage === "bible") next.bible = value as Artifacts["bible"];
          else next.board = value as Artifacts["board"];
        } catch {
          /* 中止或版本缺失时跳过该工序 */
        }
      }));
      if (!controller.signal.aborted) setContents(next);
    })();
    return () => controller.abort();
  }, [projectId, versionsKey]);

  return contents;
}
